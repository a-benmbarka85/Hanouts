"""
Port Interface - Hexagonal Architecture
Defines the contract for User persistence
ASVS L3 compliance: tenant isolation, audit trail
"""

from abc import ABC, abstractmethod
from datetime import datetime
from typing import Optional, List
from .domain_events import UserEvent, UserLogin, BiometricEnabled, PinVerified


class UserRepository(ABC):
    """Port for User persistence"""

    @abstractmethod
    async def find_by_id(self, user_id: str, tenant_id: Optional[str] = None) -> Optional["User"]:
        """Find user by ID with optional tenant isolation"""
        pass

    @abstractmethod
    async def find_by_email(self, email: str, tenant_id: Optional[str] = None) -> Optional["User"]:
        """Find user by email with tenant isolation"""
        pass

    @abstractmethod
    async def save(self, user: "User") -> None:
        """Persist user"""
        pass

    @abstractmethod
    async def find_active_users(
        self, tenant_id: str, limit: int = 100, offset: int = 0
    ) -> List["User"]:
        """List active users for tenant"""
        pass

    @abstractmethod
    async def exists(self, user_id: str, tenant_id: Optional[str] = None) -> bool:
        """Check if user exists"""
        pass


class EventStore(ABC):
    """Port for audit trail storage"""

    @abstractmethod
    async def append(self, event: UserEvent) -> None:
        """Append event to event store"""
        pass

    @abstractmethod
    async def get_events(
        self, aggregate_id: str, from_event: Optional[datetime] = None
    ) -> List[UserEvent]:
        """Get events for aggregate"""
        pass

    @abstractmethod
    async def get_user_events(
        self, user_id: str, tenant_id: str, limit: int = 100
    ) -> List[UserEvent]:
        """Get events for user in tenant context"""
        pass


# Import User here to avoid circular dependency
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from hanout_auth.domain.entities.User import User