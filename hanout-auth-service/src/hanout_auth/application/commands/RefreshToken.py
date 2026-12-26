"""
Use Case: Refresh Token - CQRS Command Handler
ASVS L3: Token rotation for security
"""

from dataclasses import dataclass
from typing import Optional
from datetime import datetime
from uuid import uuid4

from hanout_auth.domain.entities.User import User
from hanout_auth.ports.UserRepository import UserRepository, EventStore
from hanout_auth.infrastructure.security.JWTService import JWTService
from hanout_auth.infrastructure.security.TokenStore import TokenStore


@dataclass
class RefreshTokenCommand:
    """Refresh token command"""
    refresh_token: str


@dataclass
class RefreshTokenResult:
    """Refresh token result"""
    success: bool
    access_token: Optional[str] = None
    new_refresh_token: Optional[str] = None
    user_id: Optional[str] = None
    failed_reason: Optional[str] = None


class RefreshTokenHandler:
    """
    Handle token refresh with rotation.
    New refresh token issued on each refresh (rotation pattern).
    """

    def __init__(
        self,
        user_repo: UserRepository,
        event_store: EventStore,
        jwt_service: JWTService,
        token_store: TokenStore,
    ):
        self.user_repo = user_repo
        self.event_store = event_store
        self.jwt_service = jwt_service
        self.token_store = token_store

    async def handle(self, command: RefreshTokenCommand) -> RefreshTokenResult:
        """Refresh access token with rotation"""
        try:
            # 1. Verify refresh token
            payload = self.jwt_service.verify_refresh_token(command.refresh_token)

            user_id = payload.get("sub")
            tenant_id = payload.get("tenant")
            jti = payload.get("jti")

            # 2. Check if token was revoked (blacklist)
            if await self.token_store.is_revoked(jti):
                await self._publish_event(
                    "RefreshTokenRevoked",
                    user_id,
                    success=False,
                    reason="token_revoked",
                )
                return RefreshTokenResult(
                    success=False,
                    failed_reason="Token was revoked",
                )

            # 3. Find user with tenant isolation
            user = await self.user_repo.find_by_id(user_id, tenant_id)
            if user is None:
                return RefreshTokenResult(
                    success=False,
                    failed_reason="User not found",
                )

            # 4. Generate new tokens
            new_jti = str(uuid4())
            access_token = self.jwt_service.generate_access_token(
                user_id=user.id,
                tenant_id=user.tenant_id,
                role=user.role.value,
                jti=new_jti,
            )
            new_refresh_token = self.jwt_service.generate_refresh_token(
                user_id=user.id,
                tenant_id=user.tenant_id,
            )

            # 5. Revoke old refresh token (rotation)
            await self.token_store.revoke(jti)

            # 6. Publish event
            await self._publish_event(
                "TokenRefreshed",
                user.id,
                success=True,
            )

            return RefreshTokenResult(
                success=True,
                access_token=access_token,
                new_refresh_token=new_refresh_token,
                user_id=user.id,
            )

        except Exception as e:
            await self._publish_event(
                "TokenRefreshFailed",
                "unknown",
                success=False,
                reason=str(e),
            )
            return RefreshTokenResult(
                success=False,
                failed_reason="Invalid refresh token",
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