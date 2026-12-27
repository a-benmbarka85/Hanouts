/**
 * Hanout POS Gateway - Bootstrap
 * API Gateway for Hanout POS System
 * ASVS L3 compliance: tenant isolation, rate limiting, audit logging
 */

import Fastify from 'fastify'
import jwt from 'jsonwebtoken'
import jwksRsa from 'jwks-rsa'
import { registerProductRoutes } from './api/productRoutes'
import { FindProductByBarcodeHandler } from './application/FindProductByBarcode'
import { RedisProductAdapter } from './infrastructure/RedisProductAdapter'
import { config, AUTH_SERVICE_URL } from './lib/config'

const app = Fastify({
  logger: true,
})

const jwks = jwksRsa({
  jwksUri: `${AUTH_SERVICE_URL}/.well-known/jwks.json`,
  cache: true,
  cacheMaxEntries: 5,
  cacheMaxAge: 600000,
})

function getKey(header: any, callback: any): void {
  jwks.getSigningKey(header.kid)
    .then(key => callback(null, key.getPublicKey()))
    .catch((error: Error) => callback(error, null))
}

app.decorate(
  'authenticate',
  async (request: any, reply: any): Promise<boolean> => {
    const authHeader = request.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      reply.code(401).send({ error: 'Unauthorized', message: 'Missing or invalid authorization header' })
      return false
    }
    const token = authHeader.substring(7)
    return new Promise((resolve) => {
      jwt.verify(token, getKey, { algorithms: ['ES256'] }, (err: any, decoded: any) => {
        if (err) {
          reply.code(401).send({ error: 'Unauthorized', message: 'Invalid token' })
          resolve(false)
          return
        }
        request.user = decoded
        resolve(true)
      })
    })
  }
)

// Initialize repository and handlers
const productRepo = new RedisProductAdapter()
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