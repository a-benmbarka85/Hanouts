"""
Domain Events - Audit trail for security compliance
OWASP ASVS L3: All authentication events logged
"""

from dataclasses import dataclass
from datetime import datetime
from typing import Optional, Dict, Any
from uuid import uuid4


@dataclass
class UserEvent:
    """Base domain event"""
    type: str
    aggregate_id: str
    timestamp: datetime
    event_id: str

    def to_dict(self) -> Dict[str, Any]:
        return {
            "type": self.type,
            "aggregate_id": self.aggregate_id,
            "timestamp": self.timestamp.isoformat(),
            "event_id": self.event_id,
        }


@dataclass
class UserLogin(UserEvent):
    """Login performed event"""
    success: bool
    failed_reason: Optional[str] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        base = super().to_dict()
        base.update({
            "success": self.success,
            "failed_reason": self.failed_reason,
            "ip_address": self.ip_address,
            "user_agent": self.user_agent,
        })
        return base


@dataclass
class UserRegistered(UserEvent):
    """New user registered event"""
    email: str
    role: str
    tenant_id: str

    def to_dict(self) -> Dict[str, Any]:
        base = super().to_dict()
        base.update({
            "email": self.email,
            "role": self.role,
            "tenant_id": self.tenant_id,
        })
        return base


@dataclass
class BiometricEnabled(UserEvent):
    """Biometric enrollment event"""
    success: bool

    def to_dict(self) -> Dict[str, Any]:
        base = super().to_dict()
        base.update({"success": self.success})
        return base


@dataclass
class BiometricVerified(UserEvent):
    """Biometric verification event"""
    success: bool

    def to_dict(self) -> Dict[str, Any]:
        base = super().to_dict()
        base.update({"success": self.success})
        return base


@dataclass
class PinVerified(UserEvent):
    """PIN verification event"""
    success: bool

    def to_dict(self) -> Dict[str, Any]:
        base = super().to_dict()
        base.update({"success": self.success})
        return base


@dataclass
class AccountLocked(UserEvent):
    """Account locked event"""
    reason: str
    locked_by: str

    def to_dict(self) -> Dict[str, Any]:
        base = super().to_dict()
        base.update({"reason": self.reason, "locked_by": self.locked_by})
        return base


@dataclass
class AccountUnlocked(UserEvent):
    """Account unlocked event"""
    unlocked_by: str

    def to_dict(self) -> Dict[str, Any]:
        base = super().to_dict()
        base.update({"unlocked_by": self.unlocked_by})
        return base


@dataclass
class RoleChanged(UserEvent):
    """Role change event"""
    old_role: str
    new_role: str
    changed_by: str

    def to_dict(self) -> Dict[str, Any]:
        base = super().to_dict()
        base.update({
            "old_role": self.old_role,
            "new_role": self.new_role,
            "changed_by": self.changed_by,
        })
        return base


@dataclass
class PinSet(UserEvent):
    """PIN set event"""
    pin_type: str  # "set" or "updated"

    def to_dict(self) -> Dict[str, Any]:
        base = super().to_dict()
        base.update({"pin_type": self.pin_type})
        return base


class InMemoryEventStore:
    """In-memory implementation of EventStore for development/testing"""

    def __init__(self):
        self._events: list[UserEvent] = []

    async def append(self, event: UserEvent) -> None:
        self._events.append(event)

    async def get_events(self, aggregate_id: str, from_event: Optional[datetime] = None) -> list[UserEvent]:
        events = [e for e in self._events if e.aggregate_id == aggregate_id]
        if from_event:
            events = [e for e in events if e.timestamp >= from_event]
        return events

    async def get_user_events(self, user_id: str, tenant_id: str, limit: int = 100) -> list[UserEvent]:
        events = [
            e for e in self._events
            if e.aggregate_id == user_id and hasattr(e, 'aggregate_id')
        ][:limit]
        return events