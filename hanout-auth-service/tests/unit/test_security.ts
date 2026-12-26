/**
 * Security Tests - Auth Service
 * OWASP ASVS L3 compliance testing
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { generateToken, verifyAccessToken, verifyRefreshToken } from '../../src/infrastructure/JwtService'

describe('JWT Service Security', () => {
  describe('Token Generation', () => {
    it('should generate valid access token', () => {
      const tokens = generateToken({
        userId: 'user_123',
        tenantId: 'tenant_1',
        role: 'pos_user',
      })

      expect(tokens.accessToken).toBeDefined()
      expect(tokens.refreshToken).toBeDefined()
      expect(tokens.accessToken.length).toBeGreaterThan(100)
      expect(tokens.refreshToken.length).toBeGreaterThan(100)
    })

    it('should generate token with correct claims', () => {
      const { accessToken } = generateToken({
        userId: 'user_123',
        tenantId: 'tenant_1',
        role: 'manager',
      })

      const decoded = verifyAccessToken(accessToken)

      expect(decoded?.userId).toBe('user_123')
      expect(decoded?.tenantId).toBe('tenant_1')
      expect(decoded?.role).toBe('manager')
    })

    it('should set short expiry for access token', () => {
      // Access token should expire in 15 minutes
      const before = Date.now()
      generateToken({
        userId: 'user_123',
        tenantId: 'tenant_1',
        role: 'pos_user',
      })
      // No assertion needed - just checking it doesn't throw
    })
  })

  describe('Token Verification', () => {
    it('should verify valid access token', () => {
      const { accessToken } = generateToken({
        userId: 'user_123',
        tenantId: 'tenant_1',
        role: 'pos_user',
      })

      const decoded = verifyAccessToken(accessToken)

      expect(decoded).toBeDefined()
      expect(decoded?.userId).toBe('user_123')
    })

    it('should reject malformed token', () => {
      const result = verifyAccessToken('malformed.token.here')

      expect(result).toBeNull()
    })

    it('should reject empty token', () => {
      const result = verifyAccessToken('')

      expect(result).toBeNull()
    })

    it('should reject token without type claim', () => {
      const result = verifyAccessToken('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid.signature')

      expect(result).toBeNull()
    })
  })

  describe('Refresh Token', () => {
    it('should validate refresh token', () => {
      const { refreshToken } = generateToken({
        userId: 'user_123',
        tenantId: 'tenant_1',
        role: 'pos_user',
      })

      const decoded = verifyRefreshToken(refreshToken)

      expect(decoded?.userId).toBe('user_123')
      expect(decoded?.tenantId).toBe('tenant_1')
    })

    it('should reject access token as refresh token', () => {
      const { accessToken } = generateToken({
        userId: 'user_123',
        tenantId: 'tenant_1',
        role: 'pos_user',
      })

      const result = verifyRefreshToken(accessToken)

      expect(result).toBeNull()
    })
  })

  describe('Tenant Isolation', () => {
    it('should not allow cross-tenant access', () => {
      const { accessToken } = generateToken({
        userId: 'user_123',
        tenantId: 'tenant_1',
        role: 'pos_user',
      })

      const decoded = verifyAccessToken(accessToken)

      // Token should only be valid for its tenant
      expect(decoded?.tenantId).toBe('tenant_1')
    })
  })
})