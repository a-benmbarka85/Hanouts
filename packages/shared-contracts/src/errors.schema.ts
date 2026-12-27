import { z } from "zod"

// ==================== Error Codes ====================

export const ERROR_CODES = {
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  ACCOUNT_LOCKED: "ACCOUNT_LOCKED",
  INVALID_TENANT: "INVALID_TENANT",
  INVALID_BARCODE: "INVALID_BARCODE",
  PRODUCT_NOT_FOUND: "PRODUCT_NOT_FOUND",
  TENANT_NOT_CONFIGURED: "TENANT_NOT_CONFIGURED",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  NETWORK_ERROR: "NETWORK_ERROR",
  SCAN_ERROR: "SCAN_ERROR",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  USER_NOT_FOUND: "USER_NOT_FOUND",
  INVALID_PIN: "INVALID_PIN",
  BIOMETRIC_FAILED: "BIOMETRIC_FAILED",
  DATABASE_ERROR: "DATABASE_ERROR",
  REDIS_ERROR: "REDIS_ERROR",
} as const

// Export ErrorCode type
export type ErrorCode = keyof typeof ERROR_CODES

// ==================== Error Schemas ====================

export const ApiErrorSchema = z.object({
  error: z.string(),
  message: z.string(),
})

export const UnauthorizedErrorSchema = z.object({
  error: z.literal("UNAUTHORIZED"),
  message: z.string(),
})

export const ForbiddenErrorSchema = z.object({
  error: z.literal("FORBIDDEN"),
  message: z.string(),
})

export const AccountLockedErrorSchema = z.object({
  error: z.literal("ACCOUNT_LOCKED"),
  message: z.string(),
})

export const ValidationErrorSchema = z.object({
  error: z.literal("INVALID_BARCODE"),
  message: z.string(),
})

export const ProductNotFoundErrorSchema = z.object({
  error: z.literal("PRODUCT_NOT_FOUND"),
  message: z.string(),
})

export const TenantNotConfiguredErrorSchema = z.object({
  error: z.literal("TENANT_NOT_CONFIGURED"),
  message: z.string(),
})

// ==================== Type Inferences ====================

export type ApiError = z.infer<typeof ApiErrorSchema>
export type UnauthorizedError = z.infer<typeof UnauthorizedErrorSchema>
export type ForbiddenError = z.infer<typeof ForbiddenErrorSchema>
export type AccountLockedError = z.infer<typeof AccountLockedErrorSchema>
export type ValidationError = z.infer<typeof ValidationErrorSchema>
export type ProductNotFoundError = z.infer<typeof ProductNotFoundErrorSchema>
export type TenantNotConfiguredError = z.infer<typeof TenantNotConfiguredErrorSchema>