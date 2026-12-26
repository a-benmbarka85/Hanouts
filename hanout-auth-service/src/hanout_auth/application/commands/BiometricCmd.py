"""
Use Case: Biometric Register - CQRS Command Handler
ASVS L3: Audit trail, tenant isolation
"""

from dataclasses import dataclass
from typing import Optional
from datetime import datetime
from uuid import uuid4

from hanout_auth.domain.entities.User import User
from hanout_auth.ports.UserRepository import UserRepository, EventStore


@dataclass
class BiometricRegisterCommand:
    """Biometric registration command"""
    user_id: str
    tenant_id: str
    template: str
    request_id: str = None

    def __post_init__(self):
        if self.request_id is None:
            self.request_id = str(uuid4())


@dataclass
class BiometricRegisterResult:
    """Biometric registration result"""
    success: bool
    user_id: Optional[str] = None
    failed_reason: Optional[str] = None


class BiometricRegisterHandler:
    """
    Handle biometric enrollment.
    Requires tenant isolation for security.
    """

    def __init__(
        self,
        user_repo: UserRepository,
        event_store: EventStore,
    ):
        self.user_repo = user_repo
        self.event_store = event_store

    async def handle(self, command: BiometricRegisterCommand) -> BiometricRegisterResult:
        """Register biometric template for user"""
        # 1. Find user with tenant isolation
        user = await self.user_repo.find_by_id(command.user_id, command.tenant_id)
        if user is None:
            await self._publish_event(
                "BiometricRegistrationFailed",
                command.user_id,
                success=False,
                reason="user_not_found",
            )
            return BiometricRegisterResult(
                success=False,
                failed_reason="User not found",
            )

        # 2. Enable biometric
        result = user.enable_biometric(template=command.template)

        # 3. Save user
        await self.user_repo.save(user)

        # 4. Publish event
        await self._publish_event(
            "BiometricEnabled",
            user.id,
            success=True,
        )

        return BiometricRegisterResult(
            success=True,
            user_id=user.id,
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