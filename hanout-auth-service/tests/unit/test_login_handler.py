"""
Unit tests for Login Command Handler
TDD: Test before implementation
"""

import pytest
from unittest.mock import AsyncMock, MagicMock
from datetime import datetime

from hanout_auth.application.commands.Login import LoginCommand, LoginHandler
from hanout_auth.domain.entities.User import User, UserRole, UserStatus


class TestLoginHandler:
    """Login handler tests"""

    @pytest.mark.asyncio
    async def test_login_success(self) -> None:
        """Successful login returns tokens"""
        # Arrange
        user = User.register(
            email="test@example.com",
            password_hash="correct_hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
        )

        mock_user_repo = AsyncMock()
        mock_user_repo.find_by_email.return_value = user

        mock_event_store = AsyncMock()
        mock_event_store.append = AsyncMock()

        mock_jwt_service = MagicMock()
        mock_jwt_service.generate_access_token.return_value = "access.token.here"
        mock_jwt_service.generate_refresh_token.return_value = "refresh.token.here"

        mock_rate_limiter = AsyncMock()
        mock_rate_limiter.is_allowed.return_value = True

        handler = LoginHandler(
            user_repo=mock_user_repo,
            event_store=mock_event_store,
            jwt_service=mock_jwt_service,
            rate_limiter=mock_rate_limiter,
        )

        cmd = LoginCommand(
            email="test@example.com",
            password="correct_hash",
            tenant_id="tenant-001",
        )

        # Act
        result = await handler.handle(cmd)

        # Assert
        assert result.success is True
        assert result.access_token == "access.token.here"
        assert result.refresh_token == "refresh.token.here"
        assert result.user_id == user.id

    @pytest.mark.asyncio
    async def test_login_wrong_password(self) -> None:
        """Wrong password returns failure"""
        user = User.register(
            email="test@example.com",
            password_hash="correct_hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
        )

        mock_user_repo = AsyncMock()
        mock_user_repo.find_by_email.return_value = user
        mock_user_repo.save = AsyncMock()

        mock_event_store = AsyncMock()
        mock_event_store.append = AsyncMock()

        mock_jwt_service = MagicMock()
        mock_rate_limiter = AsyncMock()
        mock_rate_limiter.is_allowed.return_value = True

        handler = LoginHandler(
            user_repo=mock_user_repo,
            event_store=mock_event_store,
            jwt_service=mock_jwt_service,
            rate_limiter=mock_rate_limiter,
        )

        cmd = LoginCommand(
            email="test@example.com",
            password="wrong_hash",
            tenant_id="tenant-001",
        )

        # Act
        result = await handler.handle(cmd)

        # Assert
        assert result.success is False
        assert result.failed_reason == "invalid_credentials"
        assert user.failed_login_attempts == 1

    @pytest.mark.asyncio
    async def test_login_rate_limited(self) -> None:
        """Rate limited login is blocked"""
        mock_user_repo = AsyncMock()
        mock_event_store = AsyncMock()
        mock_jwt_service = MagicMock()
        mock_rate_limiter = AsyncMock()
        mock_rate_limiter.is_allowed.return_value = False

        handler = LoginHandler(
            user_repo=mock_user_repo,
            event_store=mock_event_store,
            jwt_service=mock_jwt_service,
            rate_limiter=mock_rate_limiter,
        )

        cmd = LoginCommand(
            email="test@example.com",
            password="any_password",
            tenant_id="tenant-001",
        )

        # Act
        result = await handler.handle(cmd)

        # Assert
        assert result.success is False
        assert result.failed_reason == "rate_limited"

    @pytest.mark.asyncio
    async def test_login_tenant_isolation(self) -> None:
        """Tenant isolation prevents cross-tenant access"""
        user = User.register(
            email="test@example.com",
            password_hash="hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
        )

        mock_user_repo = AsyncMock()
        mock_user_repo.find_by_email.return_value = user

        mock_event_store = AsyncMock()
        mock_jwt_service = MagicMock()
        mock_rate_limiter = AsyncMock()
        mock_rate_limiter.is_allowed.return_value = True

        handler = LoginHandler(
            user_repo=mock_user_repo,
            event_store=mock_event_store,
            jwt_service=mock_jwt_service,
            rate_limiter=mock_rate_limiter,
        )

        # Try to login with different tenant
        cmd = LoginCommand(
            email="test@example.com",
            password="hash",
            tenant_id="tenant-002",  # Different tenant
        )

        # Act
        result = await handler.handle(cmd)

        # Assert - Should fail due to tenant mismatch
        assert result.success is False


class TestLoginRateLimiting:
    """Rate limiting integration tests"""

    @pytest.mark.asyncio
    async def test_account_locks_after_five_attempts(self) -> None:
        """Account locks after 5 failed attempts"""
        user = User.register(
            email="test@example.com",
            password_hash="correct_hash",
            role=UserRole.POS_USER,
            tenant_id="tenant-001",
        )

        mock_user_repo = AsyncMock()
        mock_user_repo.find_by_email.return_value = user
        mock_user_repo.save = AsyncMock()

        mock_event_store = AsyncMock()
        mock_event_store.append = AsyncMock()

        mock_jwt_service = MagicMock()
        mock_rate_limiter = AsyncMock()
        mock_rate_limiter.is_allowed.return_value = True

        handler = LoginHandler(
            user_repo=mock_user_repo,
            event_store=mock_event_store,
            jwt_service=mock_jwt_service,
            rate_limiter=mock_rate_limiter,
        )

        # 5 failed attempts
        for _ in range(5):
            cmd = LoginCommand(
                email="test@example.com",
                password="wrong",
                tenant_id="tenant-001",
            )
            await handler.handle(cmd)

        # 6th attempt should find locked account
        assert user.status == UserStatus.LOCKED
        assert user.locked_until is not None