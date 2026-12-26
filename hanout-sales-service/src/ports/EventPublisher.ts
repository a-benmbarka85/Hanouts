/**
 * Port Interface - Event Publisher
 * Hexagonal Architecture: Domain events go through this port
 */

import {
  SaleItemAdded,
  ItemRemoved,
  SaleCompleted,
  SaleCancelled,
} from '../domain/sale/Sale'

export interface EventPublisher {
  publish<T extends DomainEvent>(event: T): Promise<void>
}

export interface DomainEvent {
  type: string
  saleId: string
  timestamp: Date
  eventId: string
}

export class InMemoryEventPublisher implements EventPublisher {
  private events: DomainEvent[] = []

  async publish<T extends DomainEvent>(event: T): Promise<void> {
    this.events.push(event)
  }

  getEvents(): DomainEvent[] {
    return [...this.events]
  }

  clear(): void {
    this.events = []
  }
}

export {
  SaleItemAdded,
  ItemRemoved,
  SaleCompleted,
  SaleCancelled,
}