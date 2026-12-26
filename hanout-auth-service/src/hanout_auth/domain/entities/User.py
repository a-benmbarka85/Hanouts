"""
User Aggregate Root - DDD Pattern for Auth Service
Implements login, register, lock methods
Security: Argon2id password hashing, JWT + PIN + Biometric auth
"""

import re
from datetime import datetime, timedelta
from enum import Enum
from typing import Optional, Literal
from dataclasses import dataclass, field
from uuid import uuid4


class UserRole(str, Enum):
    """User roles in POS system"""
    POS_USER = "pos_user"
    MANAGER = "manager"
    ADMIN = "admin"


class UserStatus(str, Enum):
    """User account status"""
    ACTIVE = "active"
    LOCKED = "locked"
    SUSPENDED = "suspended"


@dataclass
class LoginResult:
    """Result of login attempt"""
    success: bool
    user_id: Optional[str] = None
    failed_reason: Optional[str] = None


@dataclass
class BiometricResult:
    """Result of biometric verification"""
    success: bool
    user_id: Optional[str] = None


@dataclass
class PinResult:
    """Result of PIN verification"""
    success: bool
    user_id: Optional[str] = None


class User:
    """
    User Aggregate Root with DDD pattern.
    Handles authentication, lockout, and biometric enrollment.
    """

    def __init__(
        self,
        id: str,
        email: str,
        password_hash: str,
        role: UserRole,
        tenant_id: str,
        created_at: datetime,
        status: UserStatus = UserStatus.ACTIVE,
        failed_login_attempts: int = 0,
        locked_until: Optional[datetime] = None,
        lock_reason: Optional[str] = None,
        pin: Optional[str] = None,
        biometric_enabled: bool = False,
        biometric_template: Optional[str] = None,
    ) -> None:
        self.id = id
        self.email = email
        self.password_hash = password_hash
        self.role = role
        self.tenant_id = tenant_id
        self.created_at = created_at
        self.status = status
        self.failed_login_attempts = failed_login_attempts
        self.locked_until = locked_until
        self.lock_reason = lock_reason
        self.pin = pin
        self.biometric_enabled = biometric_enabled
        self.biometric_template = biometric_template

    @classmethod
    def register(
        cls,
        email: str,
        password_hash: str,
        role: UserRole,
        tenant_id: str,
        pin: Optional[str] = None,
        biometric_enabled: bool = False,
        biometric_template: Optional[str] = None,
    ) -> "User":
        """
        Factory method to register a new user.
        Uses TDD approach for domain validation.
        """
        if not cls._validate_email(email):
            raise ValueError("INVALID_EMAIL")

        if pin is not None and not cls._validate_pin(pin):
            raise ValueError("PIN_MUST_be_6_digits")

        return cls(
            id=str(uuid4()),
            email=email.lower(),
            password_hash=password_hash,
            role=role,
            tenant_id=tenant_id,
            created_at=datetime.utcnow(),
            status=UserStatus.ACTIVE,
            failed_login_attempts=0,
            locked_until=None,
            lock_reason=None,
            pin=pin,
            biometric_enabled=biometric_enabled,
            biometric_template=biometric_template,
        )

    @staticmethod
    def _validate_email(email: str) -> bool:
        """Email validation per ASVS V2.3"""
        pattern = r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"
        return bool(re.match(pattern, email))

    @staticmethod
    def _validate_pin(pin: str) -> bool:
        """PIN must be exactly 6 digits"""
        return bool(re.match(r"^\d{6}$", pin))

    def login(self, password_hash: str, tenant_id: str) -> dict:
        """
        Authenticate user with password.
        Returns domain event 'LoginPerformed'.
        """
        if self.tenant_id != tenant_id:
            self.failed_login_attempts += 1
            self._check_lockout()
            return {
                "type": "LoginPerformed",
                "aggregate_id": self.id,
                "success": False,
                "failed_reason": "tenant_mismatch",
                "timestamp": datetime.utcnow(),
                "event_id": str(uuid4()),
            }

        if self.status != UserStatus.ACTIVE:
            return {
                "type": "LoginPerformed",
                "aggregate_id": self.id,
                "success": False,
                "failed_reason": f"account_{self.status.value}",
                "timestamp": datetime.utcnow(),
                "event_id": str(uuid4()),
            }

        if self.password_hash != password_hash:
            self.failed_login_attempts += 1
            self._check_lockout()
            return {
                "type": "LoginPerformed",
                "aggregate_id": self.id,
                "success": False,
                "failed_reason": "invalid_password",
                "timestamp": datetime.utcnow(),
                "event_id": str(uuid4()),
            }

        # Reset failed attempts on successful login
        self.failed_login_attempts = 0
        self.locked_until = None

        return {
            "type": "LoginPerformed",
            "aggregate_id": self.id,
            "success": True,
            "timestamp": datetime.utcnow(),
            "event_id": str(uuid4()),
        }

    def _check_lockout(self) -> None:
        """Lock account after 5 failed attempts"""
        if self.failed_login_attempts >= 5:
            self.lock(reason="too_many_attempts", locked_by="system")

    def lock(self, reason: str, locked_by: str = "admin") -> None:
        """
        Manually lock user account.
        Used by admin or automatic lockout.
        """
        self.status = UserStatus.LOCKED
        self.locked_until = datetime.utcnow() + timedelta(hours=24)
        self.lock_reason = reason

    def unlock(self) -> None:
        """Unlock user account and reset counters"""
        self.status = UserStatus.ACTIVE
        self.failed_login_attempts = 0
        self.locked_until = None
        self.lock_reason = None

    def change_role(self, new_role: UserRole) -> None:
        """Change user role (admin operation only)"""
        self.role = new_role

    def enable_biometric(self, template: str) -> dict:
        """Enable biometric authentication with template"""
        self.biometric_enabled = True
        self.biometric_template = template
        return {
            "type": "BiometricEnabled",
            "aggregate_id": self.id,
            "success": True,
            "template_preview": template[:20] + "..." if len(template) > 20 else template,
            "timestamp": datetime.utcnow(),
            "event_id": str(uuid4()),
        }

    def verify_biometric(self, template: str) -> BiometricResult:
        """Verify biometric template against stored template"""
        if not self.biometric_enabled:
            return BiometricResult(success=False, user_id=None)

        if self.biometric_template is None:
            return BiometricResult(success=False, user_id=None)

        # Use constant-time comparison to prevent timing attacks
        if self._constant_time_compare(template, self.biometric_template):
            return BiometricResult(success=True, user_id=self.id)
        return BiometricResult(success=False, user_id=None)

    def _constant_time_compare(self, a: str, b: str) -> bool:
        """Prevent timing attacks on template comparison"""
        if len(a) != len(b):
            return False
        result = 0
        for x, y in zip(a, b):
            result |= ord(x) ^ ord(y)
        return result == 0

    def set_pin(self, pin: str) -> None:
        """Set or update user PIN"""
        if not self._validate_pin(pin):
            raise ValueError("PIN_MUST_be_6_digits")
        self.pin = pin

    def verify_pin(self, pin: str) -> PinResult:
        """Verify PIN against stored PIN"""
        if self.pin is None:
            return PinResult(success=False, user_id=None)
        if self._constant_time_compare(pin, self.pin):
            return PinResult(success=True, user_id=self.id)
        return PinResult(success=False, user_id=None)