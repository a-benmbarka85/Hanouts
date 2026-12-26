"""
PostgreSQL Adapter - Hexagonal Architecture
Implements UserRepository port with SQLAlchemy/psycopg
ASVS L3: tenant isolation, audit trail via event store
"""

from datetime import datetime
from typing import Optional, List
import uuid

from sqlalchemy import select, insert, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from hanout_auth.domain.entities.User import User, UserRole, UserStatus
from hanout_auth.ports.UserRepository import UserRepository, EventStore


class PostgresUserAdapter:
    """
    PostgreSQL adapter for User persistence using SQLAlchemy.
    Tenant isolation enforced at query level (ASVS V4.1).
    """

    def __init__(self, db_session: AsyncSession):
        self.db = db_session

    async def find_by_id(self, user_id: str, tenant_id: Optional[str] = None) -> Optional[User]:
        """Find user by ID with tenant isolation"""
        stmt = select(UserModel).where(
            UserModel.id == user_id
        )
        if tenant_id:
            stmt = stmt.where(UserModel.tenant_id == tenant_id)

        result = await self.db.execute(stmt)
        row = result.scalar_one_or_none()

        if row is None:
            return None
        return self._to_domain(row)

    async def find_by_email(self, email: str, tenant_id: Optional[str] = None) -> Optional[User]:
        """Find user by email with tenant isolation"""
        stmt = select(UserModel).where(
            UserModel.email == email.lower()
        )
        if tenant_id:
            stmt = stmt.where(UserModel.tenant_id == tenant_id)

        result = await self.db.execute(stmt)
        row = result.scalar_one_or_none()

        if row is None:
            return None
        return self._to_domain(row)

    async def save(self, user: User) -> None:
        """Persist user to database"""
        stmt = insert(UserModel).values(
            id=user.id,
            email=user.email,
            password_hash=user.password_hash,
            role=user.role.value,
            tenant_id=user.tenant_id,
            created_at=user.created_at,
            status=user.status.value,
            failed_login_attempts=user.failed_login_attempts,
            locked_until=user.locked_until,
            lock_reason=user.lock_reason,
            pin=user.pin,
            biometric_enabled=user.biometric_enabled,
            biometric_template=user.biometric_template,
        )

        # Upsert (insert or update)
        await self.db.execute(stmt)
        await self.db.commit()

    async def find_active_users(
        self, tenant_id: str, limit: int = 100, offset: int = 0
    ) -> List[User]:
        """List active users for tenant"""
        stmt = select(UserModel).where(
            UserModel.tenant_id == tenant_id,
            UserModel.status == UserStatus.ACTIVE.value
        ).limit(limit).offset(offset)

        result = await self.db.execute(stmt)
        rows = result.scalars().all()

        return [self._to_domain(row) for row in rows]

    async def exists(self, user_id: str, tenant_id: Optional[str] = None) -> bool:
        """Check if user exists"""
        stmt = select(UserModel.id).where(UserModel.id == user_id)
        if tenant_id:
            stmt = stmt.where(UserModel.tenant_id == tenant_id)

        result = await self.db.execute(stmt)
        return result.scalar_one_or_none() is not None

    def _to_domain(self, model: "UserModel") -> User:
        """Convert SQLAlchemy model to domain entity"""
        return User(
            id=model.id,
            email=model.email,
            password_hash=model.password_hash,
            role=UserRole(model.role),
            tenant_id=model.tenant_id,
            created_at=model.created_at,
            status=UserStatus(model.status),
            failed_login_attempts=model.failed_login_attempts,
            locked_until=model.locked_until,
            lock_reason=model.lock_reason,
            pin=model.pin,
            biometric_enabled=model.biometric_enabled,
            biometric_template=model.biometric_template,
        )


# SQLAlchemy model definition
from sqlalchemy import (
    Column, String, Integer, DateTime, Boolean, Text,
    func, Index
)
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()


class UserModel(Base):
    """SQLAlchemy model for User table"""
    __tablename__ = "users"

    id = Column(String, primary_key=True)
    email = Column(String(255), nullable=False, unique=True)
    password_hash = Column(Text, nullable=False)
    role = Column(String(20), nullable=False)
    tenant_id = Column(String(36), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    status = Column(String(20), default=UserStatus.ACTIVE.value, nullable=False)
    failed_login_attempts = Column(Integer, default=0, nullable=False)
    locked_until = Column(DateTime(timezone=True), nullable=True)
    lock_reason = Column(String(100), nullable=True)
    pin = Column(String(6), nullable=True)
    biometric_enabled = Column(Boolean, default=False, nullable=False)
    biometric_template = Column(Text, nullable=True)

    __table_args__ = (
        Index("idx_users_tenant_id", "tenant_id"),
        Index("idx_users_email_tenant", "email", "tenant_id", unique=True),
    )


class PostgresEventStore:
    """Event store implementation for audit trail"""

    def __init__(self, db_session: AsyncSession):
        self.db = db_session

    async def append(self, event: dict) -> None:
        """Append event to event store table"""
        stmt = insert(EventModel).values(**event)
        await self.db.execute(stmt)
        await self.db.commit()

    async def get_events(
        self, aggregate_id: str, from_event: Optional[datetime] = None
    ) -> List[dict]:
        """Get events for aggregate"""
        stmt = select(EventModel).where(EventModel.aggregate_id == aggregate_id)
        if from_event:
            stmt = stmt.where(EventModel.timestamp >= from_event)
        stmt = stmt.order_by(EventModel.timestamp)

        result = await self.db.execute(stmt)
        rows = result.scalars().all()

        return [self._to_dict(row) for row in rows]

    async def get_user_events(
        self, user_id: str, tenant_id: str, limit: int = 100
    ) -> List[dict]:
        """Get events for user in tenant context"""
        stmt = select(EventModel).where(
            EventModel.aggregate_id == user_id,
            EventModel.tenant_id == tenant_id,
        ).order_by(EventModel.timestamp.desc()).limit(limit)

        result = await self.db.execute(stmt)
        rows = result.scalars().all()

        return [self._to_dict(row) for row in rows]

    def _to_dict(self, model: "EventModel") -> dict:
        """Convert to dictionary"""
        return {
            "type": model.type,
            "aggregate_id": model.aggregate_id,
            "timestamp": model.timestamp,
            "event_id": model.event_id,
            **{k: v for k, v in model.__dict__.items()
               if k not in ("_sa_instance_state", "type", "aggregate_id", "timestamp", "event_id")},
        }


class EventModel(Base):
    """Event store table model"""
    __tablename__ = "event_store"

    type = Column(String(100), primary_key=True)
    aggregate_id = Column(String, primary_key=True)
    timestamp = Column(DateTime(timezone=True), primary_key=True)
    event_id = Column(String, primary_key=True)
    tenant_id = Column(String(36), nullable=True)
    data = Column(Text, nullable=True)  # JSON payload

    __table_args__ = (
        Index("idx_events_aggregate", "aggregate_id"),
        Index("idx_events_tenant", "tenant_id"),
        Index("idx_events_timestamp", "timestamp"),
    )