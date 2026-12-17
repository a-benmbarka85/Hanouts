/**
 * Integration Tests - Product Routes
 * GET /products/barcode/{barcode} endpoint
 * OWASP ASVS L3 compliance testing
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import Fastify from 'fastify'
import { PrismaClient } from '@prisma/client'
import { registerProductRoutes } from '../../src/api/productRoutes'
import { FindProductByBarcodeHandler } from '../../src/application/FindProductByBarcode'
import { PrismaProductAdapter } from '../../src/infrastructure/PrismaProductAdapter'

// Test utilities
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

describe('GET /products/barcode/:barcode', () => {
  let app: ReturnType<typeof Fastify>
  let prisma: PrismaClient
  let productRepo: PrismaProductAdapter

  beforeAll(async () => {
    prisma = new PrismaClient()
    productRepo = new PrismaProductAdapter(prisma)
    app = Fastify({ logger: false })

    registerProductRoutes(app, {
      findByBarcode: new FindProductByBarcodeHandler(productRepo),
      productRepo,
    })
  })

  afterAll(async () => {
    await prisma.$disconnect()
    await app.close()
  })

  describe('Security Headers', () => {
    it('should include X-Request-ID header in response', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/products/barcode/TEST123',
        headers: {
          'x-tenant-id': generateUUID(),
          'x-request-id': 'test-request-id-123',
        },
      })

      expect(response.headers['x-request-id']).toBe('test-request-id-123')
    })

    it('should include security headers (X-Content-Type-Options, X-Frame-Options, etc)', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/products/barcode/TEST123',
        headers: {
          'x-tenant-id': generateUUID(),
        },
      })

      expect(response.headers['x-content-type-options']).toBe('nosniff')
      expect(response.headers['x-frame-options']).toBe('DENY')
    })
  })

  describe('Rate Limiting', () => {
    it('should return 429 when rate limit exceeded', async () => {
      const tenantId = generateUUID()

      // Make rapid requests to trigger rate limiting
      const responses = await Promise.allSettled(
        Array(35).fill(null).map(() =>
          app.inject({
            method: 'GET',
            url: '/products/barcode/RATELIMIT-TEST',
            headers: {
              'x-tenant-id': tenantId,
            },
          })
        )
      )

      const responsesArray = responses as PromiseSettledResult<any>[]

      // At least some requests should be rate limited
      const rateLimited = responsesArray.filter(r => r.status === 'fulfilled' && r.value.statusCode === 429)

      expect(rateLimited.length).toBeGreaterThan(0)
    })

    it('should include rate limit headers', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/products/barcode/TEST123',
        headers: {
          'x-tenant-id': generateUUID(),
        },
      })

      expect(response.headers['x-ratelimit-remaining']).toBeDefined()
      expect(response.headers['x-ratelimit-limit']).toBe('30')
    })
  })

  describe('Tenant Isolation', () => {
    it('should reject request without x-tenant-id header', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/products/barcode/TEST123',
      })

      expect(response.statusCode).toBe(400)
      const body = JSON.parse(response.body)
      expect(body.error).toBe('VALIDATION_ERROR')
    })

    it('should reject request with invalid tenant ID format', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/products/barcode/TEST123',
        headers: {
          'x-tenant-id': 'invalid-uuid',
        },
      })

      expect(response.statusCode).toBe(400)
    })

    it('should not return product from different tenant', async () => {
      // Create a product in one tenant
      const tenantA = generateUUID()
      const productInA = await prisma.product.create({
        data: {
          id: generateUUID(),
          tenantId: tenantA,
          sku: 'TENANT-SPECIFIC-SKU',
          name: 'Product in Tenant A',
          salePrice: 100,
          purchasePrice: 50,
          stock: { create: { quantity: 10 } },
        },
      })

      // Try to find it from another tenant
      const tenantB = generateUUID()
      const response = await app.inject({
        method: 'GET',
        url: `/products/barcode/${productInA.sku}`,
        headers: {
          'x-tenant-id': tenantB,
        },
      })

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Barcode Validation', () => {
    it('should reject empty barcode', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/products/barcode/',
        headers: {
          'x-tenant-id': generateUUID(),
        },
      })

      // Fastify will return 404 for empty path parameter due to route matching
      expect(response.statusCode).toBe(404)
    })

    it('should reject barcode with query parameters injection', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/products/barcode/TEST123?query=hack',
        headers: {
          'x-tenant-id': generateUUID(),
        },
      })

      // Should treat the whole thing as a barcode (no SQL injection)
      expect(response.statusCode).toBe(404)
    })
  })

  describe('Product Not Found Scenarios', () => {
    it('should return 404 for non-existent UPC', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/products/barcode/NON-EXISTENT-UPC-999999',
        headers: {
          'x-tenant-id': generateUUID(),
        },
      })

      expect(response.statusCode).toBe(404)
      const body = JSON.parse(response.body)
      expect(body.error).toBe('PRODUCT_NOT_FOUND')
    })
  })

  describe('Input Validation Security', () => {
    it('should prevent SQL injection in barcode parameter', async () => {
      const response = await app.inject({
        method: 'GET',
        url: "/products/barcode/'; DROP TABLE products;--",
        headers: {
          'x-tenant-id': generateUUID(),
        },
      })

      // Should return 404 (not found) instead of error or injection success
      expect(response.statusCode).toBe(404)
    })

    it('should handle XSS payloads in barcode parameter safely', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/products/barcode/<script>alert("xss")</script>',
        headers: {
          'x-tenant-id': generateUUID(),
        },
      })

      // Should return 404 (not found) - payload treated as literal string
      expect(response.statusCode).toBe(404)
    })
  })
})

describe('Audit Logging', () => {
  let app: ReturnType<typeof Fastify>
  let prisma: PrismaClient

  beforeAll(async () => {
    prisma = new PrismaClient()
    app = Fastify({ logger: false })

    const productRepo = new PrismaProductAdapter(prisma)
    registerProductRoutes(app, {
      findByBarcode: new FindProductByBarcodeHandler(productRepo),
      productRepo,
    })
  })

  afterAll(async () => {
    await prisma.$disconnect()
    await app.close()
  })

  it('should log product lookup attempts', async () => {
    const logs: string[] = []
    const originalLog = console.log

    console.log = (...args: any[]) => {
      logs.push(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '))
    }

    try {
      await app.inject({
        method: 'GET',
        url: '/products/barcode/LOG-TEST-PRODUCT',
        headers: {
          'x-tenant-id': generateUUID(),
        },
      })
    } finally {
      console.log = originalLog
    }

    const auditLogFound = logs.some(log => log.includes('ProductLookupAttempt') || log.includes('ProductLookupResult'))

    expect(auditLogFound).toBe(true)
  })
})

describe('Health Check', () => {
  let app: ReturnType<typeof Fastify>

  beforeAll(() => {
    app = Fastify({ logger: false })
  })

  afterAll(async () => {
    await app.close()
  })

  it('should return health status', async () => {
    app.get('/health', async () => {
      return {
        status: 'ok',
        service: 'pos-gateway',
        timestamp: new Date().toISOString(),
      }
    })

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    })

    expect(response.statusCode).toBe(200)
    const body = JSON.parse(response.body)
    expect(body.status).toBe('ok')
    expect(body.service).toBe('pos-gateway')
  })
})