"""
Pytest configuration and fixtures for Auth Service tests
"""

import pytest
from unittest.mock import AsyncMock, MagicMock


@pytest.fixture
def mock_user_repo():
    """Mock User Repository"""
    repo = AsyncMock()
    repo.find_by_id = AsyncMock()
    repo.find_by_email = AsyncMock()
    repo.save = AsyncMock()
    repo.find_active_users = AsyncMock(return_value=[])
    repo.exists = AsyncMock(return_value=False)
    return repo


@pytest.fixture
def mock_event_store():
    """Mock Event Store"""
    store = AsyncMock()
    store.append = AsyncMock()
    store.get_events = AsyncMock(return_value=[])
    store.get_user_events = AsyncMock(return_value=[])
    return store


@pytest.fixture
def mock_jwt_service():
    """Mock JWT Service"""
    service = MagicMock()
    service.generate_access_token = MagicMock(return_value="access.token.here")
    service.generate_refresh_token = MagicMock(return_value="refresh.token.here")
    service.decode_token = MagicMock()
    service.verify_access_token = MagicMock()
    service.verify_refresh_token = MagicMock()
    return service


@pytest.fixture
def mock_rate_limiter():
    """Mock Rate Limiter"""
    limiter = AsyncMock()
    limiter.is_allowed = AsyncMock(return_value=True)
    limiter.increment = AsyncMock(return_value=1)
    limiter.reset = AsyncMock()
    return limiter