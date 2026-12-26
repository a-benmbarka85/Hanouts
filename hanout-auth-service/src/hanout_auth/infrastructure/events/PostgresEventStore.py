"""
PostgreSQL Event Store - Hexagonal Adapter
Implements EventStore port with SQLAlchemy for durable audit trail
ASVS L3 V6.1/V6.2: append-only audit log with indexed tenant queries
"""

import json
from datetime import datetime
from typing import Optional, List

from sqlalchemy import select, insert
from sqlalchemy.ext.asyncio import AsyncSession

from hanout_auth.ports.UserRepository import EventStore
from hanout_auth.ports.domain_events import UserEvent


class PostgresEventStore(EventStore):
    """SQLAlchemy adapter for the EventStore port backed by event_store table"""

    def __init__(self, db_session: AsyncSession):
        self.db = db_session

    async def append(self, event: UserEvent) -> None:
        """Append serialized event to event_store table"""
        from hanout_auth.infrastructure.adapters.PostgresUserAdapter import EventModel

        payload = event.to_dict()
        tenant_id = getattr(event, "tenant_id", None)
        stmt = insert(EventModel).values(
            type=event.type,
            aggregate_id=event.aggregate_id,
            timestamp=event.timestamp,
            event_id=event.event_id,
            tenant_id=tenant_id,
            data=json.dumps(payload),
        )
        await self.db.execute(stmt)
        await self.db.commit()

    async def get_events(
        self, aggregate_id: str, from_event: Optional[datetime] = None
    ) -> List[UserEvent]:
        """Get events for aggregate ordered by timestamp"""
        from hanout_auth.infrastructure.adapters.PostgresUserAdapter import EventModel

        stmt = select(EventModel).where(EventModel.aggregate_id == aggregate_id)
        if from_event:
            stmt = stmt.where(EventModel.timestamp >= from_event)
        stmt = stmt.order_by(EventModel.timestamp)

        result = await self.db.execute(stmt)
        rows = result.scalars().all()
        return [self._to_event(row) for row in rows]

    async def get_user_events(
        self, user_id: str, tenant_id: str, limit: int = 100
    ) -> List[UserEvent]:
        """Get events for user in tenant context"""
        from hanout_auth.infrastructure.adapters.PostgresUserAdapter import EventModel

        stmt = (
            select(EventModel)
            .where(
                EventModel.aggregate_id == user_id,
                EventModel.tenant_id == tenant_id,
            )
            .order_by(EventModel.timestamp.desc())
            .limit(limit)
        )

        result = await self.db.execute(stmt)
        rows = result.scalars().all()
        return [self._to_event(row) for row in rows]

    def _to_event(self, model) -> UserEvent:
        return UserEvent(
            type=model.type,
            aggregate_id=model.aggregate_id,
            timestamp=model.timestamp,
            event_id=model.event_id,
        )
