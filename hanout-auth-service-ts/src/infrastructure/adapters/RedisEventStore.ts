import IORedis from "ioredis"
import { EventStore } from "../../domain/ports/EventStore"
import { UserEvent } from "../../domain/ports/EventStore"

const STREAM_KEY = "hanout:auth:events"
const MAX_STREAM_LEN = 100_000

export class RedisEventStore implements EventStore {
  constructor(
    private redis: IORedis,
    private streamKey: string = STREAM_KEY,
    private maxLen: number = MAX_STREAM_LEN
  ) {}

  async append(event: UserEvent | Record<string, unknown>): Promise<void> {
    const eventData = event instanceof Object && "to_dict" in event
      ? (event as { to_dict: () => Record<string, unknown> }).to_dict()
      : event as Record<string, unknown>

    await this.redis.xadd(
      this.streamKey,
      "MAXLEN",
      this.maxLen,
      "APPROX",
      "data",
      JSON.stringify(eventData)
    )
  }

  async getEvents(streamId: string, from?: Date): Promise<UserEvent[]> {
    const min = from ? from.toISOString() : "-"
    const entries = await this.redis.xrange(this.streamKey, min, "+")

    const events: UserEvent[] = []
    for (const entry of entries) {
      const id = entry[0]
      const fields = entry[1]
      const dataIndex = fields.indexOf("data")
      if (dataIndex !== -1 && fields[dataIndex + 1]) {
        const data = JSON.parse(fields[dataIndex + 1])
        events.push(this.toUserEvent(data))
      }
    }

    return events.filter((e) => e.aggregateId === streamId)
  }

  async getUserEvents(userId: string, tenantId: string, limit = 100): Promise<UserEvent[]> {
    const allEvents = await this.getEvents(userId)
    return allEvents.slice(-limit)
  }

  private toUserEvent(data: Record<string, unknown>): UserEvent {
    const timestamp = data.timestamp
    return {
      type: String(data.type ?? "unknown"),
      aggregateId: String(data.aggregate_id ?? data.aggregateId ?? ""),
      timestamp: typeof timestamp === "string" ? new Date(timestamp) : new Date(),
      eventId: String(data.event_id ?? data.eventId ?? crypto.randomUUID()),
    }
  }
}