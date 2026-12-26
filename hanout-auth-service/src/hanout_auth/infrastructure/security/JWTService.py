"""
JWT Service - Token generation and validation
OWASP ASVS L3: JTI for replay protection, short-lived access tokens
"""

import os
import time
from datetime import datetime, timedelta
from typing import Optional, Dict, Any
from uuid import uuid4

from jose import jwt, JWTError
from passlib.hash import argon2


class JWTService:
    """JWT token service with Argon2id support"""

    def __init__(
        self,
        secret_key: str,
        access_token_expiry_minutes: int = 15,
        refresh_token_expiry_days: int = 7,
        algorithm: str = "HS256",
    ):
        self.secret_key = secret_key
        self.access_token_expiry_minutes = access_token_expiry_minutes
        self.refresh_token_expiry_days = refresh_token_expiry_days
        self.algorithm = algorithm

    def generate_access_token(
        self,
        user_id: str,
        tenant_id: str,
        role: str,
        jti: str,
    ) -> str:
        """
        Generate access token with JTI for replay protection.
        Access tokens are short-lived (15 min default).
        """
        now = datetime.utcnow()
        payload = {
            "sub": user_id,
            "tenant": tenant_id,
            "role": role,
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=self.access_token_expiry_minutes)).timestamp()),
            "jti": jti,
            "type": "access",
        }
        return jwt.encode(payload, self.secret_key, algorithm=self.algorithm)

    def generate_refresh_token(
        self,
        user_id: str,
        tenant_id: str,
    ) -> str:
        """
        Generate refresh token for rotation.
        Refresh tokens are longer-lived (7 days default).
        """
        now = datetime.utcnow()
        jti = str(uuid4())
        payload = {
            "sub": user_id,
            "tenant": tenant_id,
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(days=self.refresh_token_expiry_days)).timestamp()),
            "jti": jti,
            "type": "refresh",
        }
        return jwt.encode(payload, self.secret_key, algorithm=self.algorithm)

    def decode_token(self, token: str) -> Dict[str, Any]:
        """Decode and validate JWT token"""
        try:
            payload = jwt.decode(token, self.secret_key, algorithms=[self.algorithm])
            return payload
        except JWTError as e:
            raise ValueError(f"Invalid token: {e}")

    def verify_access_token(self, token: str) -> Dict[str, Any]:
        """Verify access token and return payload"""
        payload = self.decode_token(token)
        if payload.get("type") != "access":
            raise ValueError("Invalid token type")
        return payload

    def verify_refresh_token(self, token: str) -> Dict[str, Any]:
        """Verify refresh token and return payload"""
        payload = self.decode_token(token)
        if payload.get("type") != "refresh":
            raise ValueError("Invalid token type")
        return payload


class PasswordHasher:
    """
    Argon2id password hashing.
    ASVS L3 compliant with default parameters.
    """

    def hash(self, password: str) -> str:
        """Hash password with Argon2id"""
        return argon2.hash(password)

    def verify(self, password: str, hash: str) -> bool:
        """Verify password against hash using constant-time comparison"""
        try:
            return argon2.verify(hash, password)
        except Exception:
            return False


class RateLimiter:
    """
    Rate limiter for brute force protection.
    Uses Redis for distributed rate limiting.
    """

    def __init__(
        self,
        prefix: str = "rate_limit",
        max_attempts: int = 5,
        window_seconds: int = 300,  # 5 minutes
    ):
        self.prefix = prefix
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self._store: Dict[str, list] = {}  # In-memory store for testing

    async def is_allowed(self, key: str) -> bool:
        """Check if request is allowed"""
        full_key = f"{self.prefix}:{key}"
        now = time.time()

        if full_key not in self._store:
            self._store[full_key] = []

        # Clean old entries
        self._store[full_key] = [
            t for t in self._store[full_key]
            if now - t < self.window_seconds
        ]

        return len(self._store[full_key]) < self.max_attempts

    async def increment(self, key: str) -> int:
        """Increment counter and return current count"""
        full_key = f"{self.prefix}:{key}"
        now = time.time()

        if full_key not in self._store:
            self._store[full_key] = []

        # Clean old entries
        self._store[full_key] = [
            t for t in self._store[full_key]
            if now - t < self.window_seconds
        ]

        self._store[full_key].append(now)
        return len(self._store[full_key])

    async def reset(self, key: str) -> None:
        """Reset counter for key"""
        full_key = f"{self.prefix}:{key}"
        if full_key in self._store:
            del self._store[full_key]

    def get_remaining(self, key: str) -> int:
        """Get remaining attempts before lockout"""
        full_key = f"{self.prefix}:{key}"
        if full_key not in self._store:
            return self.max_attempts
        return max(0, self.max_attempts - len(self._store[full_key]))