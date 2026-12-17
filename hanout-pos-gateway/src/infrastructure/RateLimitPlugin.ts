/**
 * Rate Limit Plugin - Fastify Plugin
 * OWASP ASVS L3: Distributed rate limiting with Redis fallback
 * Pattern: Sliding window counter with Lua script for atomicity
 */

import { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { createClient, RedisClientType } from 'redis'

interface RateLimitOptions {
  max: number
  windowMs: number
  redisUrl?: string
}

interface CounterState {
  count: number
  resetTime: number
}

// In-memory fallback Store (for Redis unavailable scenarios)
class InMemoryStore {
  private counters = new Map<string, CounterState>()

  get(key: string): CounterState | undefined {
    return this.counters.get(key)
  }

  set(key: string, value: CounterState): void {
    this.counters.set(key, value)
  }

  delete(key: string): void {
    this.counters.delete(key)
  }
}

// Lua script for atomic sliding window rate limiting
const RATE_LIMIT_SCRIPT = `
  local key = KEYS[1]
  local now = tonumber(ARGV[1])
  local window_ms = tonumber(ARGV[2])
  local max_requests = tonumber(ARGV[3])

  local window_seconds = window_ms / 1000

  -- Remove expired entries
  redis.call('ZREMRANGEBYSCORE', key, 0, now - window_seconds)

  -- Count current entries
  local count = redis.call('ZCARD', key)

  if tonumber(count) < max_requests then
    -- Add current request
    redis.call('ZADD', key, now, now)
    redis.call('EXPIRE', key, window_seconds)
    return {1, max_requests - count - 1}
  else
    return {0, 0}
  end
`

export const RateLimitPlugin: FastifyPluginAsync<RateLimitOptions> = async (
  fastify,
  options
) => {
  const { max, windowMs, redisUrl } = options

  // Redis client initialization (lazy connection)
  let redisClient: RedisClientType | null = null
  let useRedis = false

  // Fallback memory store
  const memoryStore = new InMemoryStore()

  // Initialize Redis on first request if configured
  async function getRedisClient(): Promise<RedisClientType | null> {
    if (redisClient) return redisClient
    if (!redisUrl) return null

    try {
      redisClient = createClient({ url: redisUrl })
      await redisClient.connect()
      useRedis = true
      fastify.log.info('Rate limiting: Redis connected')
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error)
      ;(fastify.log as any).warn('Rate limiting: Redis unavailable, using in-memory fallback', { errMsg })
      redisClient = null
    }

    return redisClient
  }

  // Extract client identifier
  function getClientKey(request: FastifyRequest): string {
    // Use X-Forwarded-For if behind proxy, fallback to IP
    const forwarded = request.headers['x-forwarded-for']
    const ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : request.ip
    return `ratelimit:${ip}`
  }

  // Core rate limit check
  async function checkRateLimit(key: string, now: number): Promise<{ allowed: boolean; remaining: number }> {
    // Try Redis first
    const client = await getRedisClient()

    if (client && useRedis) {
      try {
        // Cast to any for Redis eval result which is not properly typed
        const result = await client.eval(RATE_LIMIT_SCRIPT, {
          keys: [key],
          arguments: [String(now), String(windowMs), String(max)]
        } as any)

        const arr = result as [number, number] | undefined
        if (arr) {
          return {
            allowed: arr[0] === 1,
            remaining: arr[1]
          }
        }
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error)
        ;(fastify.log as any).error('Rate limiting: Redis error, falling back to memory', { errMsg })
      }
    }

    // Fallback to in-memory store
    const nowTime = Date.now()
    const counter = memoryStore.get(key)

    if (!counter || counter.resetTime < nowTime) {
      memoryStore.set(key, { count: 1, resetTime: nowTime + windowMs })
      return { allowed: true, remaining: max - 1 }
    }

    counter.count++

    if (counter.count > max) {
      return { allowed: false, remaining: 0 }
    }

    return { allowed: true, remaining: max - counter.count }
  }

  // Middleware hook
  fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    const key = getClientKey(request)
    const now = Date.now()

    const { allowed, remaining } = await checkRateLimit(key, now)

    if (!allowed) {
      // OWASP ASVS L3: Generic error without revealing internal state
      reply.status(429).send({ error: 'Too Many Requests' })
      return
    }

    // Set rate limit headers (RFC 6585 standard)
    reply.headers({
      'X-RateLimit-Remaining': String(remaining),
      'X-RateLimit-Limit': String(max),
      'X-RateLimit-Reset': String(Math.ceil((now + windowMs) / 1000))
    })
  })
}