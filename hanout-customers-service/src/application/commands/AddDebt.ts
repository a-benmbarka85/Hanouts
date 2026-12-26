/**
 * Use Case: Add Debt to Customer - CQRS Command Handler
 * RED-GREEN-REFACTOR TDD implementation
 */

import { Decimal } from 'decimal.js'
import { z } from 'zod'
import { Customer } from '../../domain/customer/Customer'
import { CustomerRepository } from '../../ports/CustomerRepository'
import { EventPublisher } from '../../ports/EventPublisher'

// Zod schema for input validation (ASVS V1.2)
export const AddDebtCommandSchema = z.object({
  customerId: z.string().uuid(),
  tenantId: z.string().uuid(),
  amount: z.union([z.string(), z.number()]).transform((v) => new Decimal(v)),
  description: z.string().max(500).optional(),
  userId: z.string().uuid(),
})

export interface AddDebtCommand {
  customerId: string
  tenantId: string
  amount: Decimal
  description?: string
  userId: string
}

export class AddDebtHandler {
  constructor(
    private customerRepo: CustomerRepository,
    private eventPublisher: EventPublisher
  ) {}

  async handle(command: AddDebtCommand): Promise<void> {
    // 1. Validate tenant isolation (ASVS V4.1)
    const customer = await this.customerRepo.findById(command.customerId, command.tenantId)
    if (!customer) {
      throw new Error('CUSTOMER_NOT_FOUND')
    }

    // 2. Domain validation (credit limit check)
    const event = customer.addDebt(command.amount, command.description)

    // 3. Persist and publish event
    await this.customerRepo.save(customer)
    await this.eventPublisher.publish(event)
  }
}