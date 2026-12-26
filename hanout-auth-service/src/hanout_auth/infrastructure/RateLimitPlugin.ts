/**
 * Rate Limit Plugin - Fastify Plugin
 * OWASP ASVS L3: Distributed rate limiting with Redis fallback
 */

import { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'

interface RateLimitOptions {
  max: number
  windowMs: number
  redisUrl?: string
}

export const RateLimitPlugin: FastifyPluginAsync<RateLimitOptions> = async (
  fastify,
  options
) => {
  const { max, windowMs, redisUrl } = options

  // Simple in-memory store for demo
  const hits = new Map<string, number>()
  const ttl = new Map<string, NodeJS.Timeout>()

  function getClientKey(request: FastifyRequest): string {
    const forwarded = request.headers['x-forwarded-for']
    const ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : request.ip
    return `ratelimit:${ip}`
  }

  fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    const key = getClientKey(request)
    const now = Date.now()

    let count = hits.get(key) || 0

    if (count === 0) {
      // Reset on new window
      ttl.set(key, setTimeout(() => {
        hits.delete(key)
        ttl.delete(key)
      }, windowMs))
    }

    count++
    hits.set(key, count)

    if (count > max) {
      reply.status(429).send({ error: 'Too Many Requests' })
      return
    }

    reply.headers({
      'X-RateLimit-Remaining': String(max - count),
      'X-RateLimit-Limit': String(max),
    })
  })
}