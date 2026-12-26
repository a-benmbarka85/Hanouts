import { z } from "zod"

export const UserRoleSchema = z.enum(["ADMIN", "MANAGER", "CASHIER", "AUDITOR"])
export const UserStatusSchema = z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"])

export type UserRole = z.infer<typeof UserRoleSchema>
export type UserStatus = z.infer<typeof UserStatusSchema>

const EmailSchema = z.string().email()
const PinSchema = z.string().regex(/^\d{6}$/, "PIN must be exactly 6 digits")

export const UserSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  email: EmailSchema,
  passwordHash: z.string().min(1),
  role: UserRoleSchema.default("CASHIER"),
  status: UserStatusSchema.default("ACTIVE"),
  lastLoginAt: z.date().optional(),
  failedLogins: z.number().int().min(0).default(0),
  createdAt: z.date(),
  updatedAt: z.date(),
  lockedUntil: z.date().optional(),
  lockReason: z.string().max(100).optional(),
  pinHash: z.string().optional(),
  biometricEnabled: z.boolean().default(false),
  biometricTemplate: z.string().optional(),
  deviceFingerprint: z.string().optional(),
})

export interface User {
  id: string
  tenantId: string
  email: string
  passwordHash: string
  role: UserRole
  status: UserStatus
  lastLoginAt: Date | null | undefined
  failedLogins: number
  createdAt: Date
  updatedAt: Date
  lockedUntil: Date | null | undefined
  lockReason: string | null | undefined
  pinHash: string | null | undefined
  biometricEnabled: boolean
  biometricTemplate: string | null | undefined
  deviceFingerprint: string | null | undefined
}

export interface LoginResult {
  success: boolean
  userId?: string
  failedReason?: string
}

export interface PinResult {
  success: boolean
  userId?: string
}

export interface BiometricResult {
  success: boolean
  userId?: string
}