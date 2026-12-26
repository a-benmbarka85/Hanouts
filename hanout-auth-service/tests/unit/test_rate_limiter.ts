/**
 * Rate Limiter Tests - Brute Force Protection
 * OWASP ASVS L3 compliance testing
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { cleanupAttempts, InMemoryRateLimiter } from '../../src/infrastructure/RateLimitPlugin'

describe('Rate Limiter', () => {
  beforeEach(() => {
    cleanupAttempts()
  })

  describe('Attempt Tracking', () => {
    it('should initialize with zero attempts', () => {
      const limiter = new InMemoryRateLimiter({ max: 5, window: 300000 })

      expect(limiter.getAttempts('key1')).toBe(0)
    })

    it('should increment attempts', () => {
      const limiter = new InMemoryRateLimiter({ max: 5, window: 300000 })

      limiter.increment('key1')
      expect(limiter.getAttempts('key1')).toBe(1)

      limiter.increment('key1')
      expect(limiter.getAttempts('key1')).toBe(2)
    })
  })

  describe('Rate Limiting', () => {
    it('should allow attempts below limit', () => {
      const limiter = new InMemoryRateLimiter({ max: 5, window: 300000 })

      expect(limiter.isAllowed('key1')).toBe(true)
    })

    it('should reject when limit exceeded', () => {
      const limiter = new InMemoryRateLimiter({ max: 3, window: 300000 })

      limiter.increment('key1')
      limiter.increment('key1')
      limiter.increment('key1')

      expect(limiter.isAllowed('key1')).toBe(false)
    })

    it('should reset attempts after window expires', async () => {
      const limiter = new InMemoryRateLimiter({ max: 3, window: 100 })

      limiter.increment('key1')
      limiter.increment('key1')
      limiter.increment('key1')

      expect(limiter.isAllowed('key1')).toBe(false)

      // Wait for window to expire
      await new Promise(resolve => setTimeout(resolve, 150))

      expect(limiter.isAllowed('key1')).toBe(true)
    })
  })

  describe('Lockout', () => {
    it('should lock account after max attempts', () => {
      const limiter = new InMemoryRateLimiter({ max: 5, window: 300000 })

      // Simulate 5 failed attempts
      for (let i = 0; i < 5; i++) {
        limiter.recordFailedAttempt('user1', 15) // 15 min lockout
      }

      expect(limiter.isLocked('user1')).toBe(true)
    })

    it('should return remaining lockout time', () => {
      const limiter = new InMemoryRateLimiter({ max: 5, window: 300000 })

      limiter.recordFailedAttempt('user1', 15)

      const remaining = limiter.getRemainingLockoutTime('user1')
      expect(remaining).toBeGreaterThan(0)
      expect(remaining).toBeLessThanOrEqual(15 * 60 * 1000)
    })
  })

  describe('Rate Limit Header', () => {
    it('should provide remaining attempts', () => {
      const limiter = new InMemoryRateLimiter({ max: 5, window: 300000 })

      limiter.increment('key1')
      limiter.increment('key1')

      const header = limiter.getRateLimitHeader('key1')
      expect(header['X-RateLimit-Remaining']).toBe('3')
      expect(header['X-RateLimit-Limit']).toBe('5')
    })
  })
})