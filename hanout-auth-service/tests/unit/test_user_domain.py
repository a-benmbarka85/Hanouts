"""
Unit tests for User Aggregate Domain Entity - TDD
Tests: login, register, lock methods
"""

import pytest
from datetime import datetime, timedelta
from hanout_auth.domain.entities.User import User, UserRole, UserStatus


class TestUserAggregate:
    """User Aggregate Root tests"""

    def test_user_registration_success(self) -> None:
        """User can be registered with valid data"""
        user = User.register(
            email="test@example.com",
            password_hash="hashed_password_123",
            role=UserRole.POS_USER,
            tenant_id="tenant-001"
        )

        assert user.id is not None
        assert user.email == "test@example.com"
        assert user.password_hash == "hashed_password_123"
        assert user.role == UserRole.POS_USER
        assert user.tenant_id == "tenant-001"
        assert user.status == UserStatus.ACTIVE
        assert user.failed_login_attempts == 0
        assert user.locked_until is None
        assert user.biometric_enabled is False
        assert user.pin is None
        assert isinstance(user.created_at, datetime)

    def test_user_registration_with_optional_fields(self) -> None:
        """User registration with PIN and biometric"""
        user = User.register(
            email="manager@example.com",
            password_hash="hashed_manager_pass",
            role=UserRole.MANAGER,
            tenant_id="tenant-001",
            pin="123456",
            biometric_enabled=True,
            biometric_template="bio_template_data"
        )

        assert user.pin == "123456"
        assert user.biometric_enabled is True
        assert user.biometric_template == "bio_template_data"
        assert user.role == UserRole.MANAGER

    def test_login_success(self) -> None:
        """Successful login returns LoginPerformed event"""
        user = User.register(
            email="user@example.com",
            password_hash="correct_hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001"
        )

        event = user.login(
            password_hash="correct_hash",
            tenant_id="tenant-001"
        )

        assert event["type"] == "LoginPerformed"
        assert event["aggregate_id"] == user.id
        assert event["success"] is True
        assert event["timestamp"] is not None

    def test_login_wrong_password(self) -> None:
        """Failed login increments failed attempts counter"""
        user = User.register(
            email="user@example.com",
            password_hash="correct_hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001"
        )

        event = user.login(
            password_hash="wrong_hash",
            tenant_id="tenant-001"
        )

        assert event["success"] is False
        assert user.failed_login_attempts == 1

    def test_login_account_lock_after_max_attempts(self) -> None:
        """Account locks after 5 failed attempts"""
        user = User.register(
            email="user@example.com",
            password_hash="correct_hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001"
        )

        for i in range(5):
            user.login("wrong_hash", "tenant-001")

        assert user.status == UserStatus.LOCKED
        assert user.locked_until is not None
        assert user.locked_until > datetime.utcnow()

    def test_lock_method_manual_lock(self) -> None:
        """Manual account lock via lock method"""
        user = User.register(
            email="user@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001"
        )

        user.lock(reason="manual_lock", locked_by="admin-001")

        assert user.status == UserStatus.LOCKED
        assert user.locked_until is not None
        assert user.lock_reason == "manual_lock"

    def test_unlock_method(self) -> None:
        """Unlock resets failed attempts and status"""
        user = User.register(
            email="user@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001"
        )

        user.lock(reason="too_many_attempts", locked_by="system")
        user.failed_login_attempts = 5
        user.unlock()

        assert user.status == UserStatus.ACTIVE
        assert user.failed_login_attempts == 0
        assert user.locked_until is None
        assert user.lock_reason is None

    def test_change_role(self) -> None:
        """User role can be changed"""
        user = User.register(
            email="user@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001"
        )

        user.change_role(UserRole.ADMIN)

        assert user.role == UserRole.ADMIN

    def test_enable_biometric(self) -> None:
        """Biometric enrollment can be enabled"""
        user = User.register(
            email="user@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001"
        )

        result = user.enable_biometric(template="new_bio_template")

        assert result["success"] is True
        assert user.biometric_enabled is True
        assert user.biometric_template == "new_bio_template"

    def test_verify_biometric_success(self) -> None:
        """Biometric verification succeeds with matching template"""
        user = User.register(
            email="user@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
            biometric_enabled=True,
            biometric_template="bio_template_abc"
        )

        result = user.verify_biometric(template="bio_template_abc")

        assert result.success is True
        assert result.user_id == user.id

    def test_verify_biometric_wrong_template(self) -> None:
        """Biometric verification fails with non-matching template"""
        user = User.register(
            email="user@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
            biometric_enabled=True,
            biometric_template="bio_template_abc"
        )

        result = user.verify_biometric(template="wrong_template")

        assert result.success is False

    def test_set_pin(self) -> None:
        """User can set a 6-digit PIN"""
        user = User.register(
            email="user@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001"
        )

        user.set_pin(pin="654321")

        assert user.pin == "654321"

    def test_verify_pin_success(self) -> None:
        """PIN verification succeeds with correct PIN"""
        user = User.register(
            email="user@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
            pin="123456"
        )

        result = user.verify_pin(pin="123456")

        assert result.success is True

    def test_verify_pin_wrong(self) -> None:
        """PIN verification fails with wrong PIN"""
        user = User.register(
            email="user@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
            pin="123456"
        )

        result = user.verify_pin(pin="000000")

        assert result.success is False


class TestUserRole:
    """UserRole enum tests"""

    def test_role_values(self) -> None:
        assert UserRole.POS_USER.value == "pos_user"
        assert UserRole.ADMIN.value == "admin"
        assert UserRole.MANAGER.value == "manager"


class TestUserStatus:
    """UserStatus enum tests"""

    def test_status_values(self) -> None:
        assert UserStatus.ACTIVE.value == "active"
        assert UserStatus.LOCKED.value == "locked"
        assert UserStatus.SUSPENDED.value == "suspended"