"""
Main application entry point for Hanout Auth Service
FastAPI application with JWT authentication
OWASP ASVS L3 compliance
"""

from os import environ
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from hanout_auth.api.auth_routes import router as auth_router
from hanout_auth.di import ConfigError, get_settings

_ALLOWED_CORS_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
_ALLOWED_CORS_HEADERS = [
    "Authorization",
    "Content-Type",
    "X-Tenant-ID",
    "X-Request-ID",
]


def get_cors_origins() -> list[str]:
    """Load CORS origins from environment; fail-fast if unset (no open fallback)"""
    raw = environ.get("CORS_ORIGINS")
    if not raw:
        raise ConfigError("Missing required environment variable: CORS_ORIGINS")
    origins = [o.strip() for o in raw.split(",") if o.strip()]
    if not origins:
        raise ConfigError("CORS_ORIGINS must contain at least one origin")
    return origins


def create_app() -> FastAPI:
    """Create FastAPI application"""
    app = FastAPI(
        title="Hanout Auth Service",
        description="Authentication service for Hanout POS - JWT + PIN + Biometric",
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    settings = get_settings()

    # CORS middleware: explicit origins from env, no wildcard
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_cors_origins(),
        allow_credentials=True,
        allow_methods=_ALLOWED_CORS_METHODS,
        allow_headers=_ALLOWED_CORS_HEADERS,
    )

    # Register routers
    app.include_router(auth_router)

    @app.on_event("startup")
    async def startup_event():
        """Initialize services on startup"""

    @app.on_event("shutdown")
    async def shutdown_event():
        """Cleanup on shutdown"""

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("src.main:app", host="0.0.0.0", port=8000, reload=True)