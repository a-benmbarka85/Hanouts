"""
Main application entry point for Hanout Auth Service
FastAPI application with JWT authentication
"""

import os
from functools import lru_cache

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from hanout_auth.api.auth_routes import router as auth_router
from hanout_auth.infrastructure.security.JWTService import JWTService
from hanout_auth.infrastructure.security.RateLimiter import RedisRateLimiter


@lru_cache()
def get_settings() -> dict:
    """Application settings from environment"""
    return {
        "secret_key": os.getenv("SECRET_KEY", "dev-secret-key-change-in-production"),
        "database_url": os.getenv("DATABASE_URL", "postgresql+psycopg://localhost/hanout_auth"),
        "redis_url": os.getenv("REDIS_URL", "redis://localhost:6379/0"),
        "access_token_expiry_minutes": int(os.getenv("ACCESS_TOKEN_EXPIRY_MINUTES", "15")),
        "refresh_token_expiry_days": int(os.getenv("REFRESH_TOKEN_EXPIRY_DAYS", "7")),
    }


def create_app() -> FastAPI:
    """Create FastAPI application"""
    app = FastAPI(
        title="Hanout Auth Service",
        description="Authentication service for Hanout POS - JWT + PIN + Biometric",
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    # CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=os.getenv("CORS_ORIGINS", "").split(",") if os.getenv("CORS_ORIGINS") else [],  # Configure properly in production
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Include routers
    app.include_router(auth_router)

    @app.on_event("startup")
    async def startup_event():
        """Initialize services on startup"""
        settings = get_settings()
        # TODO: Initialize Redis, database connections

    @app.on_event("shutdown")
    async def shutdown_event():
        """Cleanup on shutdown"""
        # TODO: Close connections

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("src.main:app", host="0.0.0.0", port=8000, reload=True)