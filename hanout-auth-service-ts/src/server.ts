import Fastify from "fastify"
import FastifyHelmet from "@fastify/helmet"
import dotenv from "dotenv"
dotenv.config()
import FastifyCors from "@fastify/cors"
import FastifyRateLimit from "@fastify/rate-limit"
import FastifyCookie from "@fastify/cookie"
import { serializerCompiler, validatorCompiler, ZodTypeProvider } from "fastify-type-provider-zod"
import IORedis from "ioredis"
import { PrismaClient } from "@prisma/client"
import { getEnvConfig, EnvConfigValidated } from "./config/env.js"
import { registerAuthRoutes } from "./api/routes/authRoutes.js"
import { PrismaUserAdapter } from "./infrastructure/adapters/PrismaUserAdapter.js"
import { RedisEventStore } from "./infrastructure/adapters/RedisEventStore.js"
import { JoseTokenService } from "./infrastructure/security/JoseTokenService.js"

const ALLOWED_CORS_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"] as const
const ALLOWED_CORS_HEADERS = [
  "Authorization",
  "Content-Type",
  "X-Tenant-ID",
  "X-Request-ID",
] as const

export async function createServer(config: EnvConfigValidated) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const app: any = Fastify({
    logger: {
      level: config.NODE_ENV === "production" ? "info" : "debug",
      redact: ['req.headers.authorization', '*.password', '*.pin', '*.token'],
    },
  }).withTypeProvider<ZodTypeProvider>()

  await app.register(FastifyCookie)

  await app.register(FastifyHelmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
    },
    referrerPolicy: { policy: "no-referrer" },
  })

  await app.register(FastifyCors as any, {
    origin: config.CORS_ORIGINS,
    methods: ALLOWED_CORS_METHODS,
    allowedHeaders: ALLOWED_CORS_HEADERS,
    credentials: true,
    maxAge: 86400,
  })

  const redis = new IORedis(config.REDIS_URL)
  await app.register(FastifyRateLimit as any, {
    max: 100,
    timeWindow: "1 minute",
    redis: redis,
  })

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)

  const prisma = new PrismaClient({ datasources: { db: { url: config.DATABASE_URL } } })
  const userRepo = new PrismaUserAdapter(prisma)
  const eventStore = new RedisEventStore(redis)
  const tokenService = new JoseTokenService(config.JWT_PRIVATE_KEY, config.JWT_PUBLIC_KEY)

  await registerAuthRoutes(app, {
    userRepo,
    tokenService,
    eventStore,
    redis,
  })

  app.get("/health", async () => {
    return { status: "healthy", timestamp: new Date().toISOString() }
  })

  return app
}

let config: EnvConfigValidated

try {
  const env = getEnvConfig()
  config = {
    NODE_ENV: env.NODE_ENV,
    PORT: env.PORT,
    DATABASE_URL: env.DATABASE_URL,
    REDIS_URL: env.REDIS_URL,
    JWT_PRIVATE_KEY: env.JWT_PRIVATE_KEY,
    JWT_PUBLIC_KEY: env.JWT_PUBLIC_KEY,
    CORS_ORIGINS: env.CORS_ORIGINS,
    ACCESS_TOKEN_EXPIRY_MINUTES: env.ACCESS_TOKEN_EXPIRY_MINUTES,
    REFRESH_TOKEN_EXPIRY_DAYS: env.REFRESH_TOKEN_EXPIRY_DAYS,
  }
} catch (err) {
  console.error("Configuration error:", err instanceof Error ? err.message : String(err))
  process.exit(1)
}

const app = await createServer(config)

const start = async () => {
  try {
    const address = await app.listen({ port: config.PORT, host: "0.0.0.0" })
    app.log.info(`Server listening at ${address}`)
  } catch (error) {
    app.log.error(error)
    process.exit(1)
  }
}

start()