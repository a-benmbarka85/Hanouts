"""
Use Case: PIN Verification - CQRS Command Handler
ASVS L3: Rate limiting, tenant isolation, audit trail
"""

from dataclasses import dataclass
from typing import Optional
from datetime import datetime
from uuid import uuid4

from hanout_auth.domain.entities.User import User
from hanout_auth.ports.UserRepository import UserRepository, EventStore
from hanout_auth.infrastructure.security.JWTService import JWTService
from hanout_auth.infrastructure.security.RateLimiter import RateLimiter


@dataclass
class PinVerifyCommand:
    """PIN verification command"""
    user_id: str
    tenant_id: str
    pin: str
    device_fingerprint: Optional[str] = None
    request_id: str = None

    def __post_init__(self):
        if self.request_id is None:
            self.request_id = str(uuid4())


@dataclass
class PinVerifyResult:
    """PIN verification result"""
    success: bool
    user_id: Optional[str] = None
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    failed_reason: Optional[str] = None


class PinVerifyHandler:
    """
    Handle PIN verification with rate limiting.
    Rate limited: 5 attempts per 5 minutes per user.
    """

    def __init__(
        self,
        user_repo: UserRepository,
        event_store: EventStore,
        jwt_service: JWTService,
        rate_limiter: RateLimiter,
    ):
        self.user_repo = user_repo
        self.event_store = event_store
        self.jwt_service = jwt_service
        self.rate_limiter = rate_limiter

    async def handle(self, command: PinVerifyCommand) -> PinVerifyResult:
        """Verify user PIN and issue tokens if valid"""
        # 1. Check rate limit
        rate_key = f"pin:{command.user_id}"
        if not await self.rate_limiter.is_allowed(rate_key):
            await self._publish_event(
                "PinVerificationBlocked",
                command.user_id,
                success=False,
                reason="rate_limited",
            )
            return PinVerifyResult(
                success=False,
                user_id=command.user_id,
                failed_reason="Too many attempts",
            )

        # 2. Find user with tenant isolation
        user = await self.user_repo.find_by_id(command.user_id, command.tenant_id)
        if user is None:
            return PinVerifyResult(
                success=False,
                failed_reason="User not found",
            )

        # 3. Verify PIN
        result = user.verify_pin(command.pin)
        if not result.success:
            await self.rate_limiter.increment(rate_key)
            await self._publish_event(
                "PinVerificationFailed",
                user.id,
                success=False,
            )
            return PinVerifyResult(
                success=False,
                user_id=user.id,
                failed_reason="Invalid PIN",
            )

        # 4. Generate tokens on success
        jti = str(uuid4())
        access_token = self.jwt_service.generate_access_token(
            user_id=user.id,
            tenant_id=user.tenant_id,
            role=user.role.value,
            jti=jti,
        )
        refresh_token = self.jwt_service.generate_refresh_token(
            user_id=user.id,
            tenant_id=user.tenant_id,
        )

        # 5. Publish success event
        await self._publish_event(
            "PinVerificationSuccess",
            user.id,
            success=True,
        )

        # Reset rate limit on success
        await self.rate_limiter.reset(rate_key)

        return PinVerifyResult(
            success=True,
            user_id=user.id,
            access_token=access_token,
            refresh_token=refresh_token,
        )

    async def _publish_event(
        self,
        event_type: str,
        user_id: str,
        success: bool,
        reason: Optional[str] = None,
    ) -> None:
        """Publish event to audit trail"""
        event = {
            "type": event_type,
            "aggregate_id": user_id,
            "timestamp": datetime.utcnow(),
            "event_id": str(uuid4()),
            "success": success,
            "reason": reason,
        }
        await self.event_store.append(event)