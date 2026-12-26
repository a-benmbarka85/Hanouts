/**
 * Use Case: Make Payment to Customer - CQRS Command Handler
 * RED-GREEN-REFACTOR TDD implementation
 */

import { Decimal } from 'decimal.js'
import { z } from 'zod'
import { Customer } from '../../domain/customer/Customer'
import { CustomerRepository } from '../../ports/CustomerRepository'
import { EventPublisher } from '../../ports/EventPublisher'

// Zod schema for input validation (ASVS V1.2)
export const MakePaymentCommandSchema = z.object({
  customerId: z.string().uuid(),
  tenantId: z.string().uuid(),
  amount: z.union([z.string(), z.number()]).transform((v) => new Decimal(v)),
  method: z.enum(['CASH', 'CARD', 'MOBILE', 'BANK_TRANSFER']),
  reference: z.string().max(100).optional(),
  userId: z.string().uuid(),
})

export interface MakePaymentCommand {
  customerId: string
  tenantId: string
  amount: Decimal
  method: 'CASH' | 'CARD' | 'MOBILE' | 'BANK_TRANSFER'
  reference?: string
  userId: string
}

export class MakePaymentHandler {
  constructor(
    private customerRepo: CustomerRepository,
    private eventPublisher: EventPublisher
  ) {}

  async handle(command: MakePaymentCommand): Promise<PaymentResult> {
    // 1. Validate tenant isolation (ASVS V4.1)
    const customer = await this.customerRepo.findById(command.customerId, command.tenantId)
    if (!customer) {
      throw new Error('CUSTOMER_NOT_FOUND')
    }

    // 2. Domain validation (payment check)
    const event = customer.makePayment(command.amount)

    // 3. Persist and publish event
    await this.customerRepo.save(customer)
    await this.eventPublisher.publish(event)

    // 4. Return result with updated state
    return {
      customerId: customer.id,
      remainingDebt: customer.currentDebt.toNumber(),
      paymentEvent: event,
    }
  }
}

export interface PaymentResult {
  customerId: string
  remainingDebt: number
  paymentEvent: {
    type: 'PaymentMade'
    aggregateId: string
    amount: Decimal
    timestamp: Date
    eventId: string
  }
}