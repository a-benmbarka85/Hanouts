"""
Use Case: Login - CQRS Command Handler
ASVS L3: Rate limiting, tenant isolation, audit trail
"""

from dataclasses import dataclass
from typing import Optional, Dict, Any
from uuid import uuid4
from datetime import datetime

from hanout_auth.domain.entities.User import User
from hanout_auth.ports.UserRepository import UserRepository, EventStore


@dataclass
class LoginCommand:
    """Login command with all required fields"""
    email: str
    password: str
    tenant_id: str
    device_fingerprint: Optional[str] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    request_id: str = None

    def __post_init__(self):
        if self.request_id is None:
            self.request_id = str(uuid4())


@dataclass
class LoginResult:
    """Login result with tokens"""
    success: bool
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    user_id: Optional[str] = None
    failed_reason: Optional[str] = None
    event_id: Optional[str] = None


class LoginHandler:
    """
    Handle login command with security measures:
    - Tenant isolation (ASVS V4.1)
    - Failed attempt tracking
    - Audit logging
    """

    def __init__(
        self,
        user_repo: UserRepository,
        event_store: EventStore,
        jwt_service: "JWTService",
        rate_limiter: "RateLimiter",
    ):
        self.user_repo = user_repo
        self.event_store = event_store
        self.jwt_service = jwt_service
        self.rate_limiter = rate_limiter

    async def handle(self, command: LoginCommand) -> LoginResult:
        """Execute login use case"""
        # 1. Check rate limiting (brute force protection)
        if not await self.rate_limiter.is_allowed(command.email):
            return LoginResult(
                success=False,
                failed_reason="rate_limited",
            )

        # 2. Find user with tenant isolation
        user = await self.user_repo.find_by_email(command.email, command.tenant_id)
        if user is None:
            await self._publish_login_event(command, None, False, "user_not_found")
            return LoginResult(
                success=False,
                failed_reason="invalid_credentials",
            )

        # 3. Attempt login
        event = user.login(command.password, command.tenant_id)

        if not event["success"]:
            # Publish failed login event
            await self._publish_login_event(command, user.id, False, event["failed_reason"])
            await self.user_repo.save(user)
            return LoginResult(
                success=False,
                failed_reason="invalid_credentials",
                user_id=user.id,
            )

        # 4. Generate tokens
        access_token = self.jwt_service.generate_access_token(
            user_id=user.id,
            tenant_id=user.tenant_id,
            role=user.role.value,
            jti=str(uuid4()),  # JWT ID for replay protection
        )

        refresh_token = self.jwt_service.generate_refresh_token(
            user_id=user.id,
            tenant_id=user.tenant_id,
        )

        # 5. Save user state
        await self.user_repo.save(user)

        # 6. Publish successful login event
        await self._publish_login_event(
            command,
            user.id,
            True,
            ip_address=command.ip_address,
            user_agent=command.user_agent,
        )

        return LoginResult(
            success=True,
            access_token=access_token,
            refresh_token=refresh_token,
            user_id=user.id,
            event_id=event["event_id"],
        )

    async def _publish_login_event(
        self,
        command: LoginCommand,
        user_id: Optional[str],
        success: bool,
        failed_reason: Optional[str] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> None:
        """Publish login event to event store for audit trail"""
        event = {
            "type": "LoginPerformed",
            "aggregate_id": user_id or f"unknown:{command.email}",
            "timestamp": datetime.utcnow(),
            "event_id": str(uuid4()),
            "success": success,
            "user_id": user_id,
            "failed_reason": failed_reason,
            "request_id": command.request_id,
            "ip_address": ip_address,
            "user_agent": user_agent,
            "tenant_id": command.tenant_id,
            "device_fingerprint": command.device_fingerprint,
        }
        await self.event_store.append(event)


# Protocol definitions for dependency injection
from typing import Protocol


class JWTService(Protocol):
    """JWT service protocol"""
    def generate_access_token(
        self, user_id: str, tenant_id: str, role: str, jti: str
    ) -> str: ...
    def generate_refresh_token(self, user_id: str, tenant_id: str) -> str: ...


class RateLimiter(Protocol):
    """Rate limiter protocol for brute force protection"""
    async def is_allowed(self, key: str) -> bool: ...
    async def increment(self, key: str) -> int: ...
    async def reset(self, key: str) -> None: ...