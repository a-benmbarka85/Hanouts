import { z } from "zod"

const BaseEventSchema = z.object({
  streamId: z.string(),
  eventType: z.string(),
  eventData: z.any(),
  version: z.number().int().min(1).default(1),
  tenantId: z.string().uuid(),
  createdAt: z.date().default(() => new Date()),
})

export const UserEventSchema = z.object({
  type: z.string(),
  aggregateId: z.string(),
  timestamp: z.date(),
  eventId: z.string().uuid(),
})

export interface UserEvent {
  type: string
  aggregateId: string
  timestamp: Date
  eventId: string
}

export interface EventStore {
  append(event: UserEvent | Record<string, unknown>): Promise<void>
  getEvents(streamId: string, from?: Date): Promise<UserEvent[]>
  getUserEvents(userId: string, tenantId: string, limit?: number): Promise<UserEvent[]>
}