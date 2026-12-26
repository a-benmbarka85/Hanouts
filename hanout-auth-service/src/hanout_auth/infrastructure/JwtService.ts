/**
 * JWT Service - Token Generation and Validation
 * Security implementation for Hanout Auth Service
 */

import jwt from 'jsonwebtoken'

interface TokenPayload {
  userId: string
  tenantId: string
  role: string
  jti?: string
}

export function generateToken(payload: TokenPayload): { accessToken: string; refreshToken: string } {
  const secret = process.env.SECRET_KEY || 'default-secret-key-change-me'

  const accessToken = jwt.sign(
    {
      sub: payload.userId,
      tenant: payload.tenantId,
      role: payload.role,
      jti: payload.jti || crypto.randomUUID(),
    },
    secret,
    { expiresIn: '15m' }
  )

  const refreshToken = jwt.sign(
    {
      sub: payload.userId,
      tenant: payload.tenantId,
      type: 'refresh',
    },
    secret,
    { expiresIn: '7d' }
  )

  return { accessToken, refreshToken }
}

export function validateRefreshToken(token: string): TokenPayload | null {
  try {
    const secret = process.env.SECRET_KEY || 'default-secret-key-change-me'
    const decoded = jwt.verify(token, secret) as any
    return {
      userId: decoded.sub,
      tenantId: decoded.tenant,
      role: decoded.role,
    }
  } catch {
    return null
  }
}