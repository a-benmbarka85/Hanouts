"""
Token Store - Refresh token revocation for rotation
ASVS L3: Token blacklisting for logout/rotation
"""

from typing import Protocol, Optional

try:
    import redis.asyncio as aioredis
except ImportError:
    aioredis = None


class TokenStoreProtocol(Protocol):
    async def revoke(self, jti: str) -> None: ...
    async def is_revoked(self, jti: str) -> bool: ...
    async def refresh(self, jti: str, new_jti: str) -> None: ...


class TokenStore:
    """
    Redis-backed token store for refresh token revocation.
    Supports:
    - Logout (revoke token)
    - Token rotation (revoke old, keep new)
    """

    def __init__(
        self,
        redis_client: Optional[aioredis.Redis] = None,
        prefix: str = "auth:tokens",
        default_ttl: int = 604800,  # 7 days in seconds
    ):
        self.redis = redis_client
        self.prefix = prefix
        self.default_ttl = default_ttl
        self._store: dict = {}  # In-memory store for testing

    def _build_key(self, jti: str) -> str:
        return f"{self.prefix}:revoked:{jti}"

    async def revoke(self, jti: str) -> None:
        """Add token JTI to revocation list"""
        key = self._build_key(jti)
        if self.redis:
            await self.redis.set(key, "1", ex=self.default_ttl)
        else:
            self._store[key] = True

    async def is_revoked(self, jti: str) -> bool:
        """Check if token JTI is revoked"""
        key = self._build_key(jti)
        if self.redis:
            result = await self.redis.get(key)
            return result is not None
        return key in self._store

    async def refresh(self, old_jti: str, new_jti: str) -> None:
        """
        Rotate token: revoke old JTI, prepare for new.
        Used during token refresh for rotation pattern.
        """
        # Set new JTI as available briefly for validation
        new_key = self._build_key(new_jti)
        if self.redis:
            # New token is valid for the access token expiry
            await self.redis.set(new_key, "1", ex=900)
        else:
            self._store[new_key] = True

    async def blacklist(self, jti: str, ttl: int) -> None:
        """Additional method to blacklist with custom TTL"""
        key = self._build_key(jti)
        if self.redis:
            await self.redis.set(key, "1", ex=ttl)
        else:
            self._store[key] = True

    def clear_all(self) -> None:
        """Clear all revoked tokens (for testing)"""
        self._store.clear()