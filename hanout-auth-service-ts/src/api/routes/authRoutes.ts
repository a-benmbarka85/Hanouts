import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify"
import { z } from "zod"
import { serializerCompiler, validatorCompiler, ZodTypeProvider } from "fastify-type-provider-zod"
import { hash, verify } from "@node-rs/argon2"
import { randomUUID } from "crypto"
import IORedis from "ioredis"
import { UserRepository, TokenService } from "../../domain/ports/UserRepository"
import { EventStore } from "../../domain/ports/EventStore"
import { UserRole } from "../../domain/entities/User"

// ==================== Schemas ====================

const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  tenant_id: z.string().min(1).max(36),
  device_fingerprint: z.string().max(128).optional(),
})

const LoginResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  token_type: z.literal("bearer"),
  expires_in: z.number().int().default(900),
  user_id: z.string(),
})

const PinRequestSchema = z.object({
  user_id: z.string(),
  tenant_id: z.string(),
  pin: z.string().length(6).regex(/^\d{6}$/, "PIN must be exactly 6 digits"),
  device_fingerprint: z.string().optional(),
})

const PinResponseSchema = z.object({
  user_id: z.string(),
  verified: z.boolean(),
  access_token: z.string().optional(),
  refresh_token: z.string().optional(),
})

const BiometricRegisterRequestSchema = z.object({
  user_id: z.string(),
  tenant_id: z.string(),
  template: z.string().min(32),
})

const BiometricRegisterResponseSchema = z.object({
  success: z.boolean(),
  user_id: z.string(),
})

const RefreshTokenRequestSchema = z.object({
  refresh_token: z.string(),
})

const RefreshTokenResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  token_type: z.literal("bearer"),
  expires_in: z.number().int().default(900),
})

const LogoutRequestSchema = z.object({})

const LogoutResponseSchema = z.object({
  message: z.string(),
})

const HealthResponseSchema = z.object({
  status: z.literal("healthy"),
  timestamp: z.string(),
})

// ==================== Redis Constants ====================

const LOCKOUT_KEY_PREFIX = "auth:lockout"
const REFRESH_TOKEN_KEY_PREFIX = "auth:refresh_token"
const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60

export interface AuthRoutesDeps {
  userRepo: UserRepository
  tokenService: TokenService
  eventStore: EventStore
  redis: IORedis
}

// ==================== Route Registration ====================

export async function registerAuthRoutes(app: FastifyInstance, deps: AuthRoutesDeps) {
  const { userRepo, tokenService, eventStore, redis } = deps
  const server = app.withTypeProvider<ZodTypeProvider>()

  // POST /auth/login
  server.post("/auth/login", {
    schema: {
      body: LoginRequestSchema,
      response: { 200: LoginResponseSchema },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as z.infer<typeof LoginRequestSchema>
    const { email, password, tenant_id, device_fingerprint } = body

    const lockoutKey = `${LOCKOUT_KEY_PREFIX}:${email}`
    const lockedUntil = await redis.get(lockoutKey)
    if (lockedUntil) {
      return reply.status(401).send({ detail: "Account locked due to too many failed attempts" })
    }

    const user = await userRepo.findByEmail(email.toLowerCase(), tenant_id)
    if (!user) {
      await eventStore.append({
        type: "LoginAttempted",
        aggregateId: email,
        timestamp: new Date(),
        eventId: randomUUID(),
        success: false,
        failed_reason: "user_not_found",
      })
      return reply.status(401).send({ detail: "Authentication failed" })
    }

    const passwordValid = await verify(user.passwordHash, password).catch(() => false)
    if (!passwordValid) {
      const failedLogins = user.failedLogins + 1
      if (failedLogins >= 5) {
        await redis.setex(lockoutKey, 24 * 60 * 60, new Date().toISOString())
        await eventStore.append({
          type: "AccountLocked",
          aggregateId: user.id,
          timestamp: new Date(),
          eventId: randomUUID(),
          reason: "too_many_attempts",
          locked_by: "system",
        })
      }
      user.failedLogins = failedLogins
      await userRepo.save(user)

      await eventStore.append({
        type: "LoginAttempted",
        aggregateId: user.id,
        timestamp: new Date(),
        eventId: randomUUID(),
        success: false,
        failed_reason: "invalid_password",
      })
      return reply.status(401).send({ detail: "Authentication failed" })
    }

    user.failedLogins = 0
    user.lastLoginAt = new Date()
    await userRepo.save(user)

    const accessToken = await tokenService.signAccessToken({
      userId: user.id,
      tenantId: tenant_id,
      role: user.role as UserRole,
    })
    const refreshToken = await tokenService.signRefreshToken({
      userId: user.id,
      tenantId: tenant_id,
    })

    await redis.setex(
      `${REFRESH_TOKEN_KEY_PREFIX}:${user.id}:${refreshToken}`,
      REFRESH_TOKEN_TTL_SECONDS,
      JSON.stringify({ userId: user.id, tenantId: tenant_id, issuedAt: new Date().toISOString() })
    )

    await eventStore.append({
      type: "LoginSucceeded",
      aggregateId: user.id,
      timestamp: new Date(),
      eventId: randomUUID(),
      success: true,
    })

    reply.setCookie("__Host-refresh_token", refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60,
      path: "/auth/refresh",
    })

    return reply.status(200).send({
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: "bearer",
      expires_in: 900,
      user_id: user.id,
    })
  })

  // POST /auth/pin
  server.post("/auth/pin", {
    schema: {
      body: PinRequestSchema,
      response: { 200: PinResponseSchema },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as z.infer<typeof PinRequestSchema>
    const { user_id, tenant_id, pin } = body

    const lockoutKey = `${LOCKOUT_KEY_PREFIX}:pin:${user_id}`
    const lockedUntil = await redis.get(lockoutKey)
    if (lockedUntil) {
      return reply.status(401).send({ detail: "PIN verification failed" })
    }

    const user = await userRepo.findById(user_id, tenant_id)
    if (!user) {
      return reply.status(401).send({ detail: "PIN verification failed" })
    }

    const pinValid = user.pinHash
      ? await verify(user.pinHash, pin).catch(() => false)
      : false

    if (!pinValid) {
      const failedLogins = user.failedLogins + 1
      if (failedLogins >= 5) {
        await redis.setex(lockoutKey, 24 * 60 * 60, new Date().toISOString())
      }
      user.failedLogins = failedLogins
      await userRepo.save(user)

      await eventStore.append({
        type: "PinVerified",
        aggregateId: user.id,
        timestamp: new Date(),
        eventId: randomUUID(),
        success: false,
      })
      return reply.status(401).send({ detail: "PIN verification failed" })
    }

    user.failedLogins = 0
    await userRepo.save(user)

    const accessToken = await tokenService.signAccessToken({
      userId: user.id,
      tenantId: tenant_id,
      role: user.role as UserRole,
    })
    const refreshToken = await tokenService.signRefreshToken({
      userId: user.id,
      tenantId: tenant_id,
    })

    await redis.setex(
      `${REFRESH_TOKEN_KEY_PREFIX}:${user.id}:${refreshToken}`,
      REFRESH_TOKEN_TTL_SECONDS,
      JSON.stringify({ userId: user.id, tenantId: tenant_id, issuedAt: new Date().toISOString() })
    )

    await eventStore.append({
      type: "PinVerified",
      aggregateId: user.id,
      timestamp: new Date(),
      eventId: randomUUID(),
      success: true,
    })

    return reply.status(200).send({
      user_id: user.id,
      verified: true,
      access_token: accessToken,
      refresh_token: refreshToken,
    })
  })

  // POST /auth/biometric/register
  server.post("/auth/biometric/register", {
    schema: {
      body: BiometricRegisterRequestSchema,
      response: { 200: BiometricRegisterResponseSchema },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as z.infer<typeof BiometricRegisterRequestSchema>
    const { user_id, tenant_id, template } = body

    const user = await userRepo.findById(user_id, tenant_id)
    if (!user) {
      return reply.status(400).send({ detail: "Biometric registration failed" })
    }

    const templateHash = await hash(template)
    user.biometricTemplate = templateHash
    await userRepo.save(user)

    await eventStore.append({
      type: "BiometricEnabled",
      aggregateId: user.id,
      timestamp: new Date(),
      eventId: randomUUID(),
      success: true,
    })

    return reply.status(200).send({
      success: true,
      user_id: user.id,
    })
  })

  // POST /auth/refresh
  server.post("/auth/refresh", {
    schema: {
      body: RefreshTokenRequestSchema,
      response: { 200: RefreshTokenResponseSchema },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body as z.infer<typeof RefreshTokenRequestSchema>
    const { refresh_token } = body

    const payload = await tokenService.verifyRefreshToken(refresh_token)
    if (!payload) {
      return reply.status(401).send({ detail: "Invalid or expired refresh token" })
    }

    const tokenKey = `${REFRESH_TOKEN_KEY_PREFIX}:${payload.userId}:${refresh_token}`
    const stored = await redis.get(tokenKey)
    if (!stored) {
      return reply.status(401).send({ detail: "Invalid or expired refresh token" })
    }

    await redis.del(tokenKey)

    const user = await userRepo.findById(payload.userId, payload.tenantId)
    if (!user) {
      return reply.status(401).send({ detail: "Invalid or expired refresh token" })
    }

    const accessToken = await tokenService.signAccessToken({
      userId: user.id,
      tenantId: user.tenantId,
      role: user.role as UserRole,
    })
    const newRefreshToken = await tokenService.signRefreshToken({
      userId: user.id,
      tenantId: user.tenantId,
    })

    await redis.setex(
      `${REFRESH_TOKEN_KEY_PREFIX}:${user.id}:${newRefreshToken}`,
      REFRESH_TOKEN_TTL_SECONDS,
      JSON.stringify({ userId: user.id, tenantId: user.tenantId, issuedAt: new Date().toISOString() })
    )

    await eventStore.append({
      type: "TokenRefreshed",
      aggregateId: user.id,
      timestamp: new Date(),
      eventId: randomUUID(),
      success: true,
    })

    reply.setCookie("__Host-refresh_token", newRefreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60,
      path: "/auth/refresh",
    })

    return reply.status(200).send({
      access_token: accessToken,
      refresh_token: newRefreshToken,
      token_type: "bearer",
      expires_in: 900,
    })
  })

  // POST /auth/logout
  server.post("/auth/logout", {
    schema: {
      body: LogoutRequestSchema,
      response: { 200: LogoutResponseSchema },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const refreshToken = reply.request.cookies["__Host-refresh_token"]

    if (refreshToken) {
      const payload = await tokenService.verifyRefreshToken(refreshToken)
      if (payload) {
        await redis.del(`${REFRESH_TOKEN_KEY_PREFIX}:${payload.userId}:${refreshToken}`)
      }
    }

    reply.clearCookie("__Host-refresh_token", { path: "/auth/refresh" })

    return reply.status(200).send({ message: "Logged out successfully" })
  })

  // GET /auth/health
  server.get("/auth/health", {}, async (_request: FastifyRequest, res: FastifyReply) => {
    return res.status(200).send({ status: "healthy", timestamp: new Date().toISOString() })
  })
}