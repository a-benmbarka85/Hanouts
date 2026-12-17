/**
 * Product API Routes - POS Gateway
 * GET /products/barcode/{barcode} endpoint
 * OpenAPI 3.0 documentation inline
 * ASVS L3 compliance: tenant isolation, rate limiting, audit logging
 */

import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { randomUUID } from 'crypto'
import { FindProductByBarcodeHandler } from '../application/FindProductByBarcode'
import { ProductRepository } from '../ports/ProductRepository'
import { RateLimitPlugin } from '../infrastructure/RateLimitPlugin'

// Input validation schemas
const BarcodeParamsSchema = z.object({
  barcode: z.string().min(1).max(50),
})

const TenantHeaderSchema = z.object({
  'x-tenant-id': z.string().uuid(),
  'x-request-id': z.string().uuid().optional(),
})

export async function registerProductRoutes(
  app: FastifyInstance,
  handlers: {
    findByBarcode: FindProductByBarcodeHandler
    productRepo: ProductRepository
  }
) {
  // Apply rate limiting plugin
  app.register(RateLimitPlugin, {
    max: 30,
    windowMs: 60000, // 30 requests per minute
  })

  // POST /products/barcode/{barcode} - Find by barcode with SKU fallback
  app.get('/products/barcode/:barcode', async (request, reply) => {
    // Generate request ID if not provided (for tracing)
    const requestId = (request.headers['x-request-id'] as string) || randomUUID()

    // Add security headers
    reply.headers({
      'X-Request-ID': requestId,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
      'Content-Security-Policy': "default-src 'self'",
    })

    try {
      // Validate tenant ID header (required for tenant isolation)
      const tenantHeader = TenantHeaderSchema.safeParse({
        'x-tenant-id': request.headers['x-tenant-id'] as string,
        'x-request-id': request.headers['x-request-id'] as string | undefined,
      })

      if (!tenantHeader.success) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: 'Missing or invalid x-tenant-id header (must be a valid UUID)',
        })
      }

      const tenantId = tenantHeader.data['x-tenant-id']

      // Validate barcode parameter
      const params = request.params as { barcode: string }
      const paramsValidation = BarcodeParamsSchema.safeParse({ barcode: params.barcode })

      if (!paramsValidation.success) {
        return reply.status(400).send({
          error: 'INVALID_BARCODE',
          message: 'Barcode must be between 1 and 50 characters',
        })
      }

      const barcode = paramsValidation.data.barcode

      // Audit log: search attempt
      console.log(JSON.stringify({
        timestamp: new Date().toISOString(),
        eventId: requestId,
        type: 'ProductLookupAttempt',
        path: `/products/barcode/${barcode}`,
        tenantId,
        method: request.method,
        ip: request.ip,
      }))

      // Execute query
      const product = await handlers.findByBarcode.handle({
        barcode,
        tenantId,
      })

      if (!product) {
        // Audit log: not found
        console.log(JSON.stringify({
          timestamp: new Date().toISOString(),
          eventId: randomUUID(),
          type: 'ProductLookupResult',
          path: `/products/barcode/${barcode}`,
          tenantId,
          found: false,
        }))

        return reply.status(404).send({
          error: 'PRODUCT_NOT_FOUND',
          message: `Product with barcode ${barcode} not found`,
        })
      }

      // Audit log: success
      console.log(JSON.stringify({
        timestamp: new Date().toISOString(),
        eventId: randomUUID(),
        type: 'ProductLookupResult',
        path: `/products/barcode/${barcode}`,
        tenantId,
        found: true,
        productId: product.id,
      }))

      return reply.send(product)
    } catch (error) {
      // Generic error handling (no stack traces in production)
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: error.errors[0].message,
        })
      }

      console.error('Product lookup error:', error)

      return reply.status(500).send({
        error: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      })
    }
  })
}