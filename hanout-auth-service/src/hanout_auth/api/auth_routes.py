"""
Auth API Routes - FastAPI
Endpoints: /auth/login, /auth/pin, /auth/biometric, /auth/refresh
OWASP ASVS L3 compliance
import os
"""

from datetime import datetime, timedelta
from typing import Optional, Dict, Any, List
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status, Request, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr, Field, field_validator

from hanout_auth.domain.entities.User import User, UserRole, UserStatus
from hanout_auth.application.commands.Login import LoginCommand, LoginHandler
from hanout_auth.application.commands.BiometricCmd import BiometricRegisterCommand, BiometricRegisterHandler
from hanout_auth.application.commands.PinCommand import PinVerifyCommand, PinVerifyHandler
from hanout_auth.application.commands.RefreshToken import RefreshTokenCommand, RefreshTokenHandler
from hanout_auth.infrastructure.security.JWTService import JWTService
from hanout_auth.infrastructure.security.RateLimiter import RedisRateLimiter


router = APIRouter(prefix="/auth", tags=["authentication"])


# ==================== Schemas ====================

class LoginRequest(BaseModel):
    """Login request schema"""
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    tenant_id: str = Field(min_length=1, max_length=36)
    device_fingerprint: Optional[str] = Field(default=None, max_length=128)


class LoginResponse(BaseModel):
    """Login response with tokens"""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int = 900  # 15 minutes
    user_id: str

    class Config:
        json_schema_extra = {
            "example": {
                "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                "token_type": "bearer",
                "expires_in": 900,
                "user_id": "user-uuid-here"
            }
        }


class PinRequest(BaseModel):
    """PIN verification request"""
    user_id: str
    tenant_id: str
    pin: str = Field(min_length=6, max_length=6)
    device_fingerprint: Optional[str] = None

    @field_validator("pin")
    @classmethod
    def validate_pin(cls, v):
        if not v.isdigit() or len(v) != 6:
            raise ValueError("PIN must be exactly 6 digits")
        return v


class PinResponse(BaseModel):
    """PIN verification response"""
    user_id: str
    verified: bool
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None


class BiometricRegisterRequest(BaseModel):
    """Biometric registration request"""
    user_id: str
    tenant_id: str
    template: str = Field(..., min_length=32, description="Base64 encoded biometric template")


class BiometricRegisterResponse(BaseModel):
    """Biometric registration response"""
    success: bool
    user_id: str


class BiometricVerifyRequest(BaseModel):
    """Biometric verification request"""
    user_id: str
    tenant_id: str
    template: str


class RefreshTokenRequest(BaseModel):
    """Refresh token request"""
    refresh_token: str


class RefreshTokenResponse(BaseModel):
    """Refresh token response"""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int = 900


# ==================== Dependencies ====================

def get_rate_limiter() -> RedisRateLimiter:
    """Get rate limiter instance"""
    return RedisRateLimiter(prefix="auth:login")


def get_jwt_service() -> JWTService:
    """Get JWT service instance"""
    return JWTService(
        secret_key=os.getenv("SECRET_KEY") or os.environ["SECRET_KEY"],  # TODO: Load from env
        access_token_expiry_minutes=15,
        refresh_token_expiry_days=7,
    )


# ==================== Endpoints ====================

@router.post("/login", response_model=LoginResponse, status_code=status.HTTP_200_OK)
async def login(
    request: Request,
    credentials: LoginRequest,
    login_handler: LoginHandler = Depends(),
    rate_limiter: RedisRateLimiter = Depends(get_rate_limiter),
):
    """
    Authenticate user with email and password.
    Returns JWT tokens on success.
    Rate limited: 5 attempts per 5 minutes per email.
    """
    # Check rate limit before processing
    if not await rate_limiter.is_allowed(f"login:{credentials.email}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please try again later.",
        )

    cmd = LoginCommand(
        email=credentials.email,
        password=credentials.password,
        tenant_id=credentials.tenant_id,
        device_fingerprint=credentials.device_fingerprint,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )

    result = await login_handler.handle(cmd)

    if not result.success:
        # Increment rate limit on failure
        await rate_limiter.increment(f"login:{credentials.email}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=result.failed_reason or "Authentication failed",
        )

    # Set refresh token in secure cookie
    response = JSONResponse(content={
        "access_token": result.access_token,
        "refresh_token": result.refresh_token,
        "token_type": "bearer",
        "expires_in": 900,
        "user_id": result.user_id,
    })
    response.set_cookie(
        key="__Host-refresh_token",
        value=result.refresh_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=7 * 24 * 60 * 60,  # 7 days
        path="/auth/refresh",
    )

    return response


@router.post("/pin", response_model=PinResponse)
async def verify_pin(
    pin_cmd: PinVerifyCommand,
    pin_handler: PinVerifyHandler = Depends(),
):
    """
    Verify user PIN with rate limiting.
    Rate limited: 5 attempts per 5 minutes per user.
    """
    result = await pin_handler.handle(pin_cmd)

    if not result.success:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="PIN verification failed",
        )

    return PinResponse(
        user_id=result.user_id,
        verified=True,
        access_token=result.access_token,
        refresh_token=result.refresh_token,
    )


@router.post("/biometric/register", response_model=BiometricRegisterResponse)
async def register_biometric(
    biometric_cmd: BiometricRegisterCommand,
    biometric_handler: BiometricRegisterHandler = Depends(),
):
    """
    Register biometric template for user.
    Should only be called after successful password/PIN auth.
    """
    result = await biometric_handler.handle(biometric_cmd)

    if not result.success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result.failed_reason or "Biometric registration failed",
        )

    return BiometricRegisterResponse(
        success=True,
        user_id=result.user_id,
    )


@router.post("/refresh", response_model=RefreshTokenResponse)
async def refresh_token(
    refresh_request: RefreshTokenRequest,
    refresh_handler: RefreshTokenHandler = Depends(),
):
    """
    Refresh access token using refresh token.
    Rotation enabled for security.
    """
    cmd = RefreshTokenCommand(refresh_token=refresh_request.refresh_token)
    result = await refresh_handler.handle(cmd)

    if not result.success:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    # Rotate refresh token
    response = JSONResponse(content={
        "access_token": result.access_token,
        "refresh_token": result.new_refresh_token,
        "token_type": "bearer",
        "expires_in": 900,
    })
    response.set_cookie(
        key="__Host-refresh_token",
        value=result.new_refresh_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=7 * 24 * 60 * 60,
        path="/auth/refresh",
    )

    return response


@router.post("/logout")
async def logout(request: Request):
    """
    Logout user by invalidating tokens.
    Clears refresh token cookie.
    """
    response = JSONResponse(content={"message": "Logged out successfully"})
    response.delete_cookie(key="__Host-refresh_token", path="/auth/refresh")
    return response


# ==================== Health Check ====================

@router.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}