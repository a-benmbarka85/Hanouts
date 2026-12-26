/**
 * Event Publisher Port
 * Hexagonal Architecture: Domain-Driven Design
 */

export interface Event {
  type: string
  aggregateId: string
  userId: string
  ip?: string
  userAgent?: string
  success: boolean
  timestamp: Date
  eventId: string
  failedReason?: string
  reason?: string
}

export interface EventPublisher {
  publish(event: Event): Promise<void>
}