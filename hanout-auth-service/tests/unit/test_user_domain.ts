/**
 * TDD Test Suite - User Domain
 * Red-Green-Refactor approach following Clean Architecture
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { User, UserRole } from '../../src/domain/entities/User'

describe('User Aggregate', () => {
  describe('Constructor', () => {
    it('should create a user with correct defaults', () => {
      const user = new User({
        email: 'test@example.com',
        passwordHash: 'hash123',
        role: 'pos_user',
        tenantId: 'tenant_1',
      })

      expect(user.id).toBeDefined()
      expect(user.email).toBe('test@example.com')
      expect(user.passwordHash).toBe('hash123')
      expect(user.role).toBe('pos_user')
      expect(user.tenantId).toBe('tenant_1')
      expect(user._failedLoginAttempts).toBe(0)
      expect(user.isLocked).toBe(false)
    })

    it('should normalize email to lowercase', () => {
      const user = new User({
        email: 'TEST@EXAMPLE.COM',
        passwordHash: 'hash123',
        role: 'pos_user',
        tenantId: 'tenant_1',
      })

      expect(user.email).toBe('test@example.com')
    })
  })

  describe('verifyPassword', () => {
    let user: User
    beforeEach(() => {
      user = new User({
        email: 'test@example.com',
        passwordHash: 'correct_hash',
        role: 'pos_user',
        tenantId: 'tenant_1',
      })
    })

    it('should return true for correct password', () => {
      const result = user.verifyPassword('correct_hash')
      expect(result).toBe(true)
      expect(user._failedLoginAttempts).toBe(0)
    })

    it('should increment failed attempts for wrong password', () => {
      expect(() => user.verifyPassword('wrong_hash')).toThrow()
      expect(user._failedLoginAttempts).toBe(1)
    })

    it('should lock account after 5 failed attempts', () => {
      expect(() => user.verifyPassword('wrong1')).toThrow()
      expect(() => user.verifyPassword('wrong2')).toThrow()
      expect(() => user.verifyPassword('wrong3')).toThrow()
      expect(() => user.verifyPassword('wrong4')).toThrow()

      // 5th attempt should lock
      expect(() => user.verifyPassword('wrong5')).toThrow('ACCOUNT_LOCKED')
      expect(user.isLocked).toBe(true)
    })

    it('should reject verification while locked', () => {
      user._lockedUntil = new Date(Date.now() + 60000)
      expect(user.isLocked).toBe(true)

      expect(() => user.verifyPassword('wrong_hash')).toThrow('ACCOUNT_LOCKED')
    })
  })

  describe('lockAccount', () => {
    it('should lock account for specified minutes', () => {
      const user = new User({
        email: 'test@example.com',
        passwordHash: 'hash123',
        role: 'pos_user',
        tenantId: 'tenant_1',
      })

      user.lockAccount(15)

      expect(user.isLocked).toBe(true)
      expect(user._lockedUntil).toBeDefined()
    })
  })

  describe('hasRole', () => {
    it('should return true for same or higher role', () => {
      const manager = new User({
        email: 'manager@example.com',
        passwordHash: 'hash123',
        role: 'manager',
        tenantId: 'tenant_1',
      })

      expect(manager.hasRole('pos_user')).toBe(true)
      expect(manager.hasRole('manager')).toBe(true)
      expect(manager.hasRole('admin')).toBe(false)
    })

    it('should return false for lower role', () => {
      const posUser = new User({
        email: 'user@example.com',
        passwordHash: 'hash123',
        role: 'pos_user',
        tenantId: 'tenant_1',
      })

      expect(posUser.hasRole('manager')).toBe(false)
      expect(posUser.hasRole('admin')).toBe(false)
    })
  })

  describe('biometric', () => {
    let user: User
    beforeEach(() => {
      user = new User({
        email: 'test@example.com',
        passwordHash: 'hash123',
        role: 'pos_user',
        tenantId: 'tenant_1',
      })
    })

    it('should enable biometric', () => {
      const template = Buffer.from('biometric_template')
      user.enableBiometric(template)

      expect(user.biometricEnabled).toBe(true)
    })

    it('should reject verification when not enabled', () => {
      expect(() => user.verifyBiometric(Buffer.from('template'))).toThrow(
        'BIOMETRIC_NOT_ENABLED'
      )
    })
  })

  describe('toJSON', () => {
    it('should serialize user to JSON without sensitive data', () => {
      const user = new User({
        email: 'test@example.com',
        passwordHash: 'secret_hash',
        role: 'manager',
        tenantId: 'tenant_1',
      })
      user._lastLoginAt = new Date('2026-12-17T10:00:00Z')

      const json = user.toJSON()

      expect(json).toEqual({
        id: user.id,
        email: 'test@example.com',
        role: 'manager',
        tenantId: 'tenant_1',
        phoneNumber: undefined,
        failedLoginAttempts: 0,
        lockedUntil: undefined,
        biometricEnabled: false,
        createdAt: user.createdAt,
        lastLoginAt: user._lastLoginAt,
      })

      // Password hash should not be in JSON
      expect(json).not.toHaveProperty('passwordHash')
    })
  })
})