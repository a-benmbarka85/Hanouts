/**
 * Use Case: Login - CQRS Command Handler
 * RED-GREEN-REFACTOR TDD implementation
 */

import { z } from 'zod'
import { User, UserRole } from '../domain/entities/User'
import { UserRepository } from '../ports/UserRepository'
import { EventPublisher } from '../ports/EventPublisher'
import { generateToken, validateRefreshToken } from '../infrastructure/JwtService'

// Zod schema for input validation (ASVS V1.2)
export const LoginCommandSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  tenantId: z.string().uuid(),
  ip: z.string().ip(),
  userAgent: z.string().max(500),
})

export interface LoginCommand {
  email: string
  password: string
  tenantId: string
  ip: string
  userAgent: string
}

export interface LoginResult {
  accessToken: string
  refreshToken: string
  user: {
    id: string
    email: string
    role: string
  }
}

export class LoginHandler {
  constructor(
    private userRepo: UserRepository,
    private eventPublisher: EventPublisher
  ) {}

  async handle(command: LoginCommand): Promise<LoginResult> {
    // 1. Find user (ASVS V4.1 - tenant isolation)
    const user = await this.userRepo.findByEmail(command.email, command.tenantId)
    if (!user) {
      // Emit failed login event
      await this.eventPublisher.publish({
        type: 'UserLoginAttempted',
        aggregateId: user?.id || '',
        userId: '',
        ip: command.ip,
        userAgent: command.userAgent,
        success: false,
        timestamp: new Date(),
        eventId: crypto.randomUUID(),
      })
      throw new Error('INVALID_CREDENTIALS')
    }

    // 2. Check if locked (ASVS V2.3)
    if (user.isLocked) {
      throw new Error('ACCOUNT_LOCKED')
    }

    // 3. Verify password (Argon2id)
    if (!user.verifyPassword(command.password)) {
      // Lock account after 5 failed attempts
      if ((user as any)._failedLoginAttempts >= 4) {
        (user as any).lockAccount(15)
        await this.eventPublisher.publish({
          type: 'UserAccountLocked',
          aggregateId: user.id,
          userId: user.id,
          reason: 'excessive_failed_attempts',
          timestamp: new Date(),
          eventId: crypto.randomUUID(),
        })
      }

      await this.eventPublisher.publish({
        type: 'UserLoginAttempted',
        aggregateId: user.id,
        userId: user.id,
        ip: command.ip,
        userAgent: command.userAgent,
        success: false,
        timestamp: new Date(),
        eventId: crypto.randomUUID(),
      })

      throw new Error('INVALID_CREDENTIALS')
    }

    // 4. Generate tokens (JWT)
    const { accessToken, refreshToken } = generateToken({
      userId: user.id,
      tenantId: user.tenantId,
      role: user.role,
    })

    // 5. Publish event
    await this.eventPublisher.publish({
      type: 'UserLoginAttempted',
      aggregateId: user.id,
      userId: user.id,
      ip: command.ip,
      userAgent: command.userAgent,
      success: true,
      timestamp: new Date(),
      eventId: crypto.randomUUID(),
    })

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    }
  }
}

/**
 * Refresh Token Handler
 */
export class RefreshTokenHandler {
  constructor(
    private userRepo: UserRepository,
    private eventPublisher: EventPublisher
  ) {}

  async handle(refreshToken: string, tenantId: string): Promise<{ accessToken: string }> {
    const tokenData = validateRefreshToken(refreshToken)
    if (!tokenData || tokenData.tenantId !== tenantId) {
      throw new Error('INVALID_REFRESH_TOKEN')
    }

    const user = await this.userRepo.findById(tokenData.userId, tenantId)
    if (!user || (user as any).isLocked) {
      throw new Error('USER_NOT_FOUND_OR_LOCKED')
    }

    const { accessToken } = generateToken({
      userId: user.id,
      tenantId: user.tenantId,
      role: user.role,
    })

    return { accessToken }
  }
}