/**
 * Configuration - Hanout POS Gateway
 * Environment variables with fail-fast validation
 * OWASP ASVS L3 compliance
 */

// Load environment variables first
import dotenv from 'dotenv'
dotenv.config()

export const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL

if (!AUTH_SERVICE_URL) {
  throw new Error('AUTH_SERVICE_URL environment variable is required')
}

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  host: process.env.HOST || '0.0.0.0',
  authService: {
    url: AUTH_SERVICE_URL,
  },
  rateLimit: {
    max: parseInt(process.env.RATE_LIMIT_MAX || '30', 10),
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
  },
  cors: {
    origins: process.env.CORS_ORIGINS?.split(',') || [],
  },
}

export interface RequestContext {
  tenantId: string
  requestId: string
  ip?: string
  userAgent?: string
}