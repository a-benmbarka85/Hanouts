/**
 * Hanout POS Gateway - Bootstrap
 * API Gateway for Hanout POS System
 * ASVS L3 compliance: tenant isolation, rate limiting, audit logging
 */

import Fastify from 'fastify'
import { PrismaClient } from '@prisma/client'
import { registerProductRoutes } from './api/productRoutes'
import { FindProductByBarcodeHandler } from './application/FindProductByBarcode'
import { PrismaProductAdapter } from './infrastructure/PrismaProductAdapter'

const prisma = new PrismaClient()
const app = Fastify({
  logger: true,
})

// Initialize repository and handlers
const productRepo = new PrismaProductAdapter(prisma)
const findByBarcodeHandler = new FindProductByBarcodeHandler(productRepo)

// Register routes
registerProductRoutes(app, {
  findByBarcode: findByBarcodeHandler,
  productRepo,
})

// Health check endpoint (ASVS L1)
app.get('/health', async () => {
  return {
    status: 'ok',
    service: 'pos-gateway',
    timestamp: new Date().toISOString(),
  }
})

// Metrics endpoint for monitoring
app.get('/metrics', async (request, reply) => {
  // Suppress unused parameter warning
  void request

  reply.headers({
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  })

  return `hanout_pos_gateway_up 1
hanout_pos_gateway_requests_total ${process.env.REQUEST_COUNT || 0}
`
})

// Start server
const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3000
    const host = process.env.HOST || '0.0.0.0'
    await app.listen({ port, host })
    app.log.info(`POS Gateway listening on ${host}:${port}`)
  } catch (error) {
    app.log.error(error)
    process.exit(1)
  }
}

start()