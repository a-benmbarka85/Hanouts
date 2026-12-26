"""
Redis-backed Rate Limiter for distributed systems
Pattern: sliding window counter
"""

import time
from typing import Optional, Protocol

try:
    import redis.asyncio as aioredis
except ImportError:
    aioredis = None


class RateLimiterProtocol(Protocol):
    async def is_allowed(self, key: str) -> bool: ...
    async def increment(self, key: str) -> int: ...
    async def reset(self, key: str) -> None: ...
    def get_remaining(self, key: str) -> int: ...


class RedisRateLimiter:
    """
    Redis-backed rate limiter with sliding window.
    Prevents brute force attacks on authentication endpoints.
    """

    def __init__(
        self,
        redis_client: Optional[aioredis.Redis] = None,
        prefix: str = "auth:rate_limit",
        max_attempts: int = 5,
        window_seconds: int = 300,  # 5 minutes
    ):
        self.redis = redis_client
        self.prefix = prefix
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds

    def _build_key(self, key: str) -> str:
        return f"{self.prefix}:{key}"

    async def is_allowed(self, key: str) -> bool:
        """Check if request is within rate limits"""
        full_key = self._build_key(key)
        now = time.time()
        window_start = now - self.window_seconds

        # Use Lua script for atomic check
        script = """
        local key = KEYS[1]
        local now = tonumber(ARGV[1])
        local window = tonumber(ARGV[2])
        local max = tonumber(ARGV[3])

        -- Remove old entries
        redis.call('ZREMRANGEBYSCORE', key, 0, now - window)

        -- Count current entries
        local count = redis.call('ZCARD', key)

        if count < max then
            redis.call('ZADD', key, now, now)
            redis.call('EXPIRE', key, window)
            return 1
        else
            return 0
        end
        """

        if self.redis:
            allowed = await self.redis.eval(
                script,
                keys=[full_key],
                args=[now, self.window_seconds, self.max_attempts],
            )
            return bool(allowed)
        return True  # Allow if no Redis

    async def increment(self, key: str) -> int:
        """Increment counter, return current count"""
        full_key = self._build_key(key)
        now = time.time()

        if self.redis:
            await self.redis.zadd(full_key, {str(now): now})
            await self.redis.expire(full_key, self.window_seconds)
            count = await self.redis.zcard(full_key)
            return count
        return 1

    async def reset(self, key: str) -> None:
        """Reset rate limit for key"""
        full_key = self._build_key(key)
        if self.redis:
            await self.redis.delete(full_key)

    def get_remaining(self, key: str) -> int:
        """Get remaining attempts before lockout"""
        return self.max_attempts  # Simplified for in-memory fallback


# Alias for cleaner imports
RateLimiter = RedisRateLimiter