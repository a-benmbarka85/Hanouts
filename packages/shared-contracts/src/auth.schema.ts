import { z } from "zod"

// ==================== Enums ====================

export const UserRoleSchema = z.enum(["ADMIN", "MANAGER", "CASHIER", "AUDITOR"])
export const UserStatusSchema = z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"])

// ==================== Auth Request Schemas ====================

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  tenant_id: z.string().min(1).max(36),
  device_fingerprint: z.string().max(128).optional(),
})

export const PinRequestSchema = z.object({
  user_id: z.string(),
  tenant_id: z.string(),
  pin: z.string().length(6).regex(/^\d{6}$/, "PIN must be exactly 6 digits"),
  device_fingerprint: z.string().optional(),
})

export const BiometricRegisterRequestSchema = z.object({
  user_id: z.string(),
  tenant_id: z.string(),
  template: z.string().min(32),
})

export const RefreshTokenRequestSchema = z.object({
  refresh_token: z.string(),
})

export const LogoutRequestSchema = z.object({})

// ==================== Auth Response Schemas ====================

export const LoginResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  token_type: z.literal("bearer"),
  expires_in: z.number().int().default(900),
  user_id: z.string(),
})

export const PinResponseSchema = z.object({
  user_id: z.string(),
  verified: z.boolean(),
  access_token: z.string().optional(),
  refresh_token: z.string().optional(),
})

export const BiometricRegisterResponseSchema = z.object({
  success: z.boolean(),
  user_id: z.string(),
})

export const RefreshTokenResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  token_type: z.literal("bearer"),
  expires_in: z.number().int().default(900),
})

export const LogoutResponseSchema = z.object({
  message: z.string(),
})

export const HealthResponseSchema = z.object({
  status: z.literal("healthy"),
  timestamp: z.string(),
})

// ==================== JWT Schemas ====================

export const JWTPayloadSchema = z.object({
  sub: z.string(),
  tenant: z.string(),
  role: UserRoleSchema,
  iat: z.number(),
  exp: z.number(),
})

export type UserRole = z.infer<typeof UserRoleSchema>
export type UserStatus = z.infer<typeof UserStatusSchema>
export type LoginRequest = z.infer<typeof LoginRequestSchema>
export type LoginResponse = z.infer<typeof LoginResponseSchema>
export type PinRequest = z.infer<typeof PinRequestSchema>
export type PinResponse = z.infer<typeof PinResponseSchema>
export type BiometricRegisterRequest = z.infer<typeof BiometricRegisterRequestSchema>
export type BiometricRegisterResponse = z.infer<typeof BiometricRegisterResponseSchema>
export type RefreshTokenRequest = z.infer<typeof RefreshTokenRequestSchema>
export type RefreshTokenResponse = z.infer<typeof RefreshTokenResponseSchema>
export type LogoutResponse = z.infer<typeof LogoutResponseSchema>
export type HealthResponse = z.infer<typeof HealthResponseSchema>
export type JWTPayload = z.infer<typeof JWTPayloadSchema>