/**
 * User Aggregate Root - Auth Context
 * DDD Aggregate with security domain logic
 */

export type UserRole = 'pos_user' | 'manager' | 'admin'

export interface User {
  id: string
  email: string
  passwordHash: string
  role: UserRole
  tenantId: string
  phoneNumber?: string
  failedLoginAttempts: number
  lockedUntil?: Date
  biometricEnabled: boolean
  createdAt: Date
}