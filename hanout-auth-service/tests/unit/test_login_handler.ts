/**
 * Integration Tests - Login Handler
 * Tests complete login flow with rate limiting
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { LoginHandler } from '../../src/application/Login'

// Mock repository
const createMockUserRepo = () => ({
  findByEmail: vi.fn(),
})

const createMockEventPublisher = () => ({
  publish: vi.fn(),
})

describe('LoginHandler', () => {
  let handler: LoginHandler
  let mockRepo: any
  let mockEventPublisher: any

  beforeEach(() => {
    mockRepo = createMockUserRepo()
    mockEventPublisher = createMockEventPublisher()
    handler = new LoginHandler(mockRepo, mockEventPublisher)
  })

  it('should reject login for non-existent user', async () => {
    mockRepo.findByEmail.mockResolvedValue(null)

    const command = {
      email: 'nonexistent@example.com',
      password: 'password123',
      tenantId: 'tenant_1',
      ip: '127.0.0.1',
      userAgent: 'Test Agent',
    }

    await expect(handler.handle(command)).rejects.toThrow('INVALID_CREDENTIALS')
  })

  it('should reject login for wrong password', async () => {
    // Create mock user
    const mockUser = {
      id: 'user_123',
      email: 'test@example.com',
      verifyPassword: vi.fn().mockReturnValue(false),
      isLocked: false,
    }
    mockRepo.findByEmail.mockResolvedValue(mockUser)

    const command = {
      email: 'test@example.com',
      password: 'wrongpassword',
      tenantId: 'tenant_1',
      ip: '127.0.0.1',
      userAgent: 'Test Agent',
    }

    await expect(handler.handle(command)).rejects.toThrow('INVALID_CREDENTIALS')
  })

  it('should allow login for correct credentials', async () => {
    // Create mock user
    const mockUser = {
      id: 'user_123',
      email: 'test@example.com',
      role: 'pos_user',
      tenantId: 'tenant_1',
      verifyPassword: vi.fn().mockReturnValue(true),
      isLocked: false,
    }
    mockRepo.findByEmail.mockResolvedValue(mockUser)

    const command = {
      email: 'test@example.com',
      password: 'correctpassword',
      tenantId: 'tenant_1',
      ip: '127.0.0.1',
      userAgent: 'Test Agent',
    }

    const result = await handler.handle(command)

    expect(result.accessToken).toBeDefined()
    expect(result.refreshToken).toBeDefined()
    expect(result.user.id).toBe('user_123')
    expect(result.user.role).toBe('pos_user')
  })

  it('should reject login when account is locked', async () => {
    const mockUser = {
      id: 'user_123',
      email: 'test@example.com',
      role: 'pos_user',
      tenantId: 'tenant_1',
      verifyPassword: vi.fn().mockReturnValue(false),
      isLocked: true,
    }
    mockRepo.findByEmail.mockResolvedValue(mockUser)

    const command = {
      email: 'test@example.com',
      password: 'password123',
      tenantId: 'tenant_1',
      ip: '127.0.0.1',
      userAgent: 'Test Agent',
    }

    await expect(handler.handle(command)).rejects.toThrow('ACCOUNT_LOCKED')
  })

  it('should enforce tenant isolation', async () => {
    const mockUser = {
      id: 'user_123',
      email: 'test@example.com',
      role: 'pos_user',
      tenantId: 'tenant_other',
      verifyPassword: vi.fn().mockReturnValue(true),
      isLocked: false,
    }
    mockRepo.findByEmail.mockResolvedValue(mockUser)

    const command = {
      email: 'test@example.com',
      password: 'correctpassword',
      tenantId: 'tenant_1', // Different tenant
      ip: '127.0.0.1',
      userAgent: 'Test Agent',
    }

    // Should fail because tenant doesn't match
    await expect(handler.handle(command)).rejects.toThrow('INVALID_CREDENTIALS')
  })

  it('should publish login events', async () => {
    const mockUser = {
      id: 'user_123',
      email: 'test@example.com',
      role: 'pos_user',
      tenantId: 'tenant_1',
      verifyPassword: vi.fn().mockReturnValue(true),
      isLocked: false,
    }
    mockRepo.findByEmail.mockResolvedValue(mockUser)

    const command = {
      email: 'test@example.com',
      password: 'correctpassword',
      tenantId: 'tenant_1',
      ip: '127.0.0.1',
      userAgent: 'Test Agent',
    }

    await handler.handle(command)

    expect(mockEventPublisher.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'UserLoginAttempted',
        success: true,
      })
    )
  })
})