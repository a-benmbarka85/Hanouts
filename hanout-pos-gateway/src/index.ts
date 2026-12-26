/**
 * Hanout POS Gateway - Bootstrap
 * API Gateway for Hanout POS System
 * ASVS L3 compliance: tenant isolation, rate limiting, audit logging
 */

import Fastify from 'fastify'
import { PrismaClient } from '@prisma/client'
import jwt from 'jsonwebtoken'
import jwksRsa from 'jwks-rsa'
import { registerProductRoutes } from './api/productRoutes'
import { FindProductByBarcodeHandler } from './application/FindProductByBarcode'
import { PrismaProductAdapter } from './infrastructure/PrismaProductAdapter'
import { config, AUTH_SERVICE_URL } from './lib/config'

const prisma = new PrismaClient()
const app = Fastify({
  logger: true,
})

const jwks = jwksRsa({
  jwksUri: `${AUTH_SERVICE_URL}/.well-known/jwks.json`,
  cache: true,
  cacheMaxEntries: 5,
  cacheMaxAge: 600000,
})

async function getKey(header: any, callback: any) {
  try {
    const key = await jwks.getSigningKey(header.kid)
    callback(null, key.getPublicKey())
  } catch (error) {
    callback(error as Error, null)
  }
}

app.decorate(
  'authenticate',
  async (request: any, reply: any) => {
    const authHeader = request.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      reply.code(401).send({ error: 'Unauthorized', message: 'Missing or invalid authorization header' })
      return false
    }
    const token = authHeader.substring(7)
    try {
      jwt.verify(token, getKey, { algorithms: ['ES256'] }, (err: any, decoded: any) => {
        if (err) {
          reply.code(401).send({ error: 'Unauthorized', message: 'Invalid token' })
          return false
        }
        request.user = decoded
      })
      return true
    } catch (error) {
      reply.code(401).send({ error: 'Unauthorized', message: 'Token verification failed' })
      return false
    }
  }
)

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
    const port = config.port
    const host = config.host
    await app.listen({ port, host })
    app.log.info(`POS Gateway listening on ${host}:${port}`)
  } catch (error) {
    app.log.error(error)
    process.exit(1)
  }
}

start()