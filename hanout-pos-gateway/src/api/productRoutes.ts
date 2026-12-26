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
import { config } from '../lib/config'

// Input validation schemas
const BarcodeParamsSchema = z.object({
  barcode: z.string().min(1).max(50),
})

export async function registerProductRoutes(
  app: FastifyInstance,
  handlers: {
    findByBarcode: FindProductByBarcodeHandler
    productRepo: ProductRepository
  }
) {
  // Apply rate limiting plugin from config
  app.register(RateLimitPlugin, {
    max: config.rateLimit.max,
    windowMs: config.rateLimit.windowMs,
  })

  // POST /products/barcode/{barcode} - Find by barcode with SKU fallback
  app.get('/products/barcode/:barcode', async (request, reply) => {
    // Generate request ID if not provided (for tracing)
    const requestId = (request.headers['x-request-id'] as string) || randomUUID()

    // Extract tenantId from authenticated user with validation
    const userTenantId = ((request as any).user as { tenantId?: string }).tenantId
    if (!userTenantId) {
      return reply.status(401).send({
        error: 'UNAUTHORIZED',
        message: 'Missing or invalid tenantId in user context',
      })
    }
    const tenantId = userTenantId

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
    request.log.info({
      event: 'ProductLookupAttempt',
      tenantId,
      userId: (request as { userId?: string }).userId,
      requestId,
      path: `/products/barcode/${barcode}`,
      method: request.method,
    }, 'Product lookup attempt')

    // Execute query
    const product = await handlers.findByBarcode.handle({
      barcode,
      tenantId,
    })

    if (!product) {
      // Audit log: not found
      request.log.info({
        event: 'ProductLookupResult',
        tenantId,
        userId: (request as { userId?: string }).userId,
        requestId,
        path: `/products/barcode/${barcode}`,
        found: false,
      }, 'Product lookup result - not found')

      return reply.status(404).send({
        error: 'PRODUCT_NOT_FOUND',
        message: `Product with barcode ${barcode} not found`,
      })
    }

    // Audit log: success
    request.log.info({
      event: 'ProductLookupResult',
      tenantId,
      userId: (request as { userId?: string }).userId,
      requestId,
      path: `/products/barcode/${barcode}`,
      found: true,
      productId: product.id,
    }, 'Product lookup result - success')

    return reply.send(product)
  })
}