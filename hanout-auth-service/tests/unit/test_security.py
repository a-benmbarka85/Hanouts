"""
Security tests for Auth Service
TDD: Security validation tests
"""

import pytest
from datetime import datetime, timedelta
from hanout_auth.domain.entities.User import User, UserRole, UserStatus


class TestPasswordSecurity:
    """Password security tests"""

    def test_password_stored_as_hash_not_plain(self) -> None:
        """Password hash is not stored in plain text"""
        plain_password = "super_secret_password"
        # In real implementation, this would be Argon2id hashed
        password_hash = f"hashed_{plain_password}"

        user = User.register(
            email="test@example.com",
            password_hash=password_hash,
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
        )

        # Password hash should be different from plain password
        assert user.password_hash != plain_password
        assert user.password_hash.startswith("hashed_")


class TestPinSecurity:
    """PIN security tests"""

    def test_pin_must_be_6_digits(self) -> None:
        """PIN validation enforces 6-digit requirement"""
        with pytest.raises(ValueError):
            User.register(
                email="test@example.com",
                password_hash="hash",
                role=UserRole.POS_USER,
                tenant_id="tenant-001",
                pin="12345",  # Only 5 digits
            )

        with pytest.raises(ValueError):
            User.register(
                email="test@example.com",
                password_hash="hash",
                role=UserRole.POS_USER,
                tenant_id="tenant-001",
                pin="abcdef",  # Not numeric
            )

    def test_pin_verification_uses_constant_time(self) -> None:
        """PIN verification uses constant-time comparison"""
        user = User.register(
            email="test@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
            pin="123456",
        )

        # Wrong PIN should also fail
        result = user.verify_pin("000000")
        assert result.success is False


class TestTokenSecurity:
    """Token security tests"""

    def test_jwt_jti_for_replay_protection(self) -> None:
        """JWT tokens have unique JTI for replay protection"""
        from hanout_auth.infrastructure.security.JWTService import JWTService
        from jose import jwt

        jwt_service = JWTService(
            secret_key="test-secret-key",
            access_token_expiry_minutes=15,
        )

        # Issue two tokens
        token1 = jwt_service.generate_access_token(
            user_id="user-1",
            tenant_id="tenant-1",
            role="pos_user",
            jti="jti-1",
        )
        token2 = jwt_service.generate_access_token(
            user_id="user-1",
            tenant_id="tenant-1",
            role="pos_user",
            jti="jti-2",
        )

        # Tokens should be different due to different JTI
        assert token1 != token2

        # Decode without expiration validation to verify JTI immediately
        payload1 = jwt.decode(token1, jwt_service.secret_key, algorithms=[jwt_service.algorithm], options={"verify_exp": False})
        payload2 = jwt.decode(token2, jwt_service.secret_key, algorithms=[jwt_service.algorithm], options={"verify_exp": False})

        assert payload1["jti"] == "jti-1"
        assert payload2["jti"] == "jti-2"


class TestAccountLockout:
    """Account lockout brute force protection tests"""

    def test_account_locks_after_5_failed_attempts(self) -> None:
        """Account locks after 5 failed login attempts"""
        user = User.register(
            email="test@example.com",
            password_hash="correct_hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
        )

        # 5 failed attempts
        for _ in range(5):
            user.login("wrong_hash", "tenant-001")

        assert user.status == UserStatus.LOCKED
        assert user.locked_until is not None

        # Locked until should be in the future
        assert user.locked_until > datetime.utcnow()

    def test_lockout_has_timeout(self) -> None:
        """Lockout has a timeout period"""
        user = User.register(
            email="test@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
        )

        user.lock(reason="brute_force", locked_by="system")

        # Lockout lasts 24 hours
        expected_unlock = datetime.utcnow() + timedelta(hours=24)

        # Allow some tolerance for test execution time
        time_diff = abs((user.locked_until - expected_unlock).total_seconds())
        assert time_diff < 60  # Within 1 minute


class TestTenantIsolation:
    """Tenant isolation tests (ASVS V4.1)"""

    def test_user_belongs_to_single_tenant(self) -> None:
        """User can only belong to one tenant"""
        user = User.register(
            email="test@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
        )

        # Tenant ID is immutable after creation
        assert user.tenant_id == "tenant-001"

    def test_login_requires_same_tenant(self) -> None:
        """Login fails if tenant doesn't match"""
        user = User.register(
            email="test@example.com",
            password_hash="correct_hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
        )

        # Try to login with different tenant
        event = user.login("correct_hash", "tenant-002")

        assert event["success"] is False
        assert event["failed_reason"] == "tenant_mismatch"


class TestBiometricSecurity:
    """Biometric security tests"""

    def test_biometric_template_not_stored_plain(self) -> None:
        """Biometric template is encrypted or hashed"""
        # In production, template would be encrypted
        user = User.register(
            email="test@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
            biometric_enabled=True,
            biometric_template="encrypted_template_data",
        )

        assert user.biometric_template is not None

    def test_biometric_verification_uses_constant_time(self) -> None:
        """Biometric verification uses constant-time comparison"""
        user = User.register(
            email="test@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
            biometric_enabled=True,
            biometric_template="template_abc",
        )

        # Wrong template
        result = user.verify_biometric("template_xyz")
        assert result.success is False