"""
Dependency Injection Container - Hanout Auth Service
Provides FastAPI dependencies with proper type hints
OWASP ASVS L3 compliance: fail-fast on missing/insecure configuration
"""

from os import environ
from typing import Annotated
from fastapi import Depends
from hanout_auth.application.commands.Login import LoginHandler
from hanout_auth.application.commands.BiometricCmd import BiometricRegisterHandler
from hanout_auth.application.commands.PinCommand import PinVerifyHandler
from hanout_auth.application.commands.RefreshToken import RefreshTokenHandler
from hanout_auth.ports.UserRepository import UserRepository, EventStore
from hanout_auth.infrastructure.security.JWTService import JWTService
from hanout_auth.infrastructure.security.RateLimiter import RedisRateLimiter
from hanout_auth.ports.domain_events import InMemoryEventStore
from hanout_auth.infrastructure.events.RedisEventStore import RedisEventStore


class ConfigError(RuntimeError):
    """Raised when required environment configuration is missing or insecure"""


_INSECURE_SECRETS = {
    "dev-secret-key-change-in-production",
    "default-secret-key-change-me",
    "changeme",
    "secret",
}


def get_settings() -> dict:
    """Load required configuration; raises ConfigError on failure (fail-fast)"""
    try:
        secret_key = environ["SECRET_KEY"]
        database_url = environ["DATABASE_URL"]
        redis_url = environ["REDIS_URL"]
    except KeyError as e:
        raise ConfigError(f"Missing required environment variable: {e.args[0]}") from None

    if secret_key in _INSECURE_SECRETS or len(secret_key) < 32:
        raise ConfigError(
            "SECRET_KEY is insecure: must be >=32 chars and not a known dev default"
        )

    return {
        "secret_key": secret_key,
        "database_url": database_url,
        "redis_url": redis_url,
        "access_token_expiry_minutes": int(environ.get("ACCESS_TOKEN_EXPIRY_MINUTES", "15")),
        "refresh_token_expiry_days": int(environ.get("REFRESH_TOKEN_EXPIRY_DAYS", "7")),
    }


def get_user_repo() -> UserRepository:
    """Get user repository instance"""
    from hanout_auth.infrastructure.adapters.PostgresUserAdapter import PostgresUserAdapter
    from prisma import PrismaClient
    get_settings()
    return PostgresUserAdapter(PrismaClient())


def get_jwt_service() -> JWTService:
    """Get JWT service instance"""
    settings = get_settings()
    return JWTService(
        secret_key=settings["secret_key"],
        access_token_expiry_minutes=settings["access_token_expiry_minutes"],
        refresh_token_expiry_days=settings["refresh_token_expiry_days"],
    )


def get_rate_limiter() -> RedisRateLimiter:
    """Get rate limiter instance"""
    get_settings()
    return RedisRateLimiter(prefix="auth:login")


def get_event_store() -> EventStore:
    """Get event store instance: Redis Streams in prod, in-memory only for tests"""
    if environ.get("ENVIRONMENT") == "test":
        return InMemoryEventStore()
    settings = get_settings()
    import redis.asyncio as aioredis
    redis_client = aioredis.from_url(
        settings["redis_url"],
        decode_responses=True,
    )
    return RedisEventStore(redis_client)


def get_login_handler(
    user_repo: Annotated[UserRepository, Depends(get_user_repo)],
    event_store: Annotated[EventStore, Depends(get_event_store)],
    jwt_service: Annotated[JWTService, Depends(get_jwt_service)],
    rate_limiter: Annotated[RedisRateLimiter, Depends(get_rate_limiter)],
) -> LoginHandler:
    """Get LoginHandler with dependencies"""
    return LoginHandler(user_repo, event_store, jwt_service, rate_limiter)


def get_pin_handler(
    user_repo: Annotated[UserRepository, Depends(get_user_repo)],
    event_store: Annotated[EventStore, Depends(get_event_store)],
    jwt_service: Annotated[JWTService, Depends(get_jwt_service)],
    rate_limiter: Annotated[RedisRateLimiter, Depends(get_rate_limiter)],
) -> PinVerifyHandler:
    """Get PinVerifyHandler with dependencies"""
    return PinVerifyHandler(user_repo, event_store, jwt_service, rate_limiter)


def get_biometric_handler(
    user_repo: Annotated[UserRepository, Depends(get_user_repo)],
    event_store: Annotated[EventStore, Depends(get_event_store)],
) -> BiometricRegisterHandler:
    """Get BiometricRegisterHandler with dependencies"""
    return BiometricRegisterHandler(user_repo, event_store)


def get_refresh_handler(
    user_repo: Annotated[UserRepository, Depends(get_user_repo)],
    event_store: Annotated[EventStore, Depends(get_event_store)],
    jwt_service: Annotated[JWTService, Depends(get_jwt_service)],
    token_store: Annotated[RedisRateLimiter, Depends(get_rate_limiter)],
) -> RefreshTokenHandler:
    """Get RefreshTokenHandler with dependencies"""
    return RefreshTokenHandler(user_repo, event_store, jwt_service, token_store)
