"""
Redis Streams Event Store - Hexagonal Adapter
Implements EventStore port with Redis Streams for durable audit trail
ASVS L3 V6.1/V6.2: immutable append-only audit log with capped retention
"""

import json
from datetime import datetime
from typing import Optional, List

import redis.asyncio as aioredis

from hanout_auth.ports.UserRepository import EventStore
from hanout_auth.ports.domain_events import UserEvent

STREAM_KEY = "hanout:auth:events"
MAX_STREAM_LEN = 100_000


class RedisEventStore(EventStore):
    """Redis Streams adapter for the EventStore port"""

    def __init__(
        self,
        redis_client: aioredis.Redis,
        stream_key: str = STREAM_KEY,
        max_len: int = MAX_STREAM_LEN,
    ):
        self.redis = redis_client
        self.stream_key = stream_key
        self.max_len = max_len

    async def append(self, event: UserEvent) -> None:
        """Append event to Redis Stream (approximate trimming to bound memory)"""
        payload = {"data": json.dumps(event.to_dict())}
        await self.redis.xadd(
            self.stream_key,
            payload,
            maxlen=self.max_len,
            approximate=True,
        )

    async def get_events(
        self, aggregate_id: str, from_event: Optional[datetime] = None
    ) -> List[UserEvent]:
        """Read stream entries and filter by aggregate_id"""
        events = await self._read_all()
        result = [e for e in events if e.aggregate_id == aggregate_id]
        if from_event:
            result = [e for e in result if e.timestamp >= from_event]
        return result

    async def get_user_events(
        self, user_id: str, tenant_id: str, limit: int = 100
    ) -> List[UserEvent]:
        """Get events for user (tenant_id stored inside event payload)"""
        events = await self._read_all()
        user_events = [
            e for e in events
            if e.aggregate_id == user_id
            and self._event_tenant(e) == tenant_id
        ]
        return user_events[-limit:]

    def _event_tenant(self, event: UserEvent) -> Optional[str]:
        for attr in ("tenant_id", "locked_by", "unlocked_by", "changed_by"):
            value = getattr(event, attr, None)
            if value is not None:
                return value
        return None

    async def _read_all(self) -> List[UserEvent]:
        """Read full stream and deserialize payloads"""
        response = await self.redis.xrange(self.stream_key, min="-", max="+")
        events: List[UserEvent] = []
        for _entry_id, fields in response:
            raw = fields.get("data")
            if not raw:
                continue
            data = json.loads(raw)
            events.append(UserEvent(
                type=data["type"],
                aggregate_id=data["aggregate_id"],
                timestamp=datetime.fromisoformat(data["timestamp"]),
                event_id=data["event_id"],
            ))
        return events
