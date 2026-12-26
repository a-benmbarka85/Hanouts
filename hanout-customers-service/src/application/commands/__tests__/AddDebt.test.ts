/**
 * TDD Test Suite - AddDebt Command
 * Red-Green-Refactor approach following Clean Architecture
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Decimal } from 'decimal.js'
import { AddDebtHandler, AddDebtCommand } from '../AddDebt'
import { Customer } from '../../../domain/customer/Customer'
import { InMemoryEventPublisher } from '../../../ports/EventPublisher'

// Mock repository
const createMockRepository = () => ({
  findById: vi.fn(),
  save: vi.fn(),
})

describe('AddDebtHandler', () => {
  let handler: AddDebtHandler
  let mockRepo: any
  let eventPublisher: InMemoryEventPublisher

  beforeEach(() => {
    mockRepo = createMockRepository()
    eventPublisher = new InMemoryEventPublisher()
    handler = new AddDebtHandler(mockRepo, eventPublisher)
  })

  it('should add debt successfully', async () => {
    const customer = new Customer({
      id: 'cust_123',
      name: 'Test Customer',
      phone: '+212600000000',
      tenantId: 'tenant_1',
      creditLimit: 5000,
    })

    mockRepo.findById.mockResolvedValue(customer)

    const command: AddDebtCommand = {
      customerId: 'cust_123',
      tenantId: 'tenant_1',
      amount: new Decimal('500'),
      description: 'Bread - 500 MAD',
      userId: 'user_1',
    }

    const result = await handler.handle(command)

    expect(customer.currentDebt).toEqual(new Decimal('500'))
    expect(mockRepo.save).toHaveBeenCalledWith(customer)
    expect(eventPublisher.getEvents()).toHaveLength(1)
  })

  it('should reject debt exceeding credit limit', async () => {
    const customer = new Customer({
      id: 'cust_123',
      name: 'Test Customer',
      phone: '+212600000000',
      tenantId: 'tenant_1',
      creditLimit: 5000,
    })

    mockRepo.findById.mockResolvedValue(customer)

    const command: AddDebtCommand = {
      customerId: 'cust_123',
      tenantId: 'tenant_1',
      amount: new Decimal('5000'), // Exact limit
      userId: 'user_1',
    }

    // First debt fills limit
    await handler.handle({ ...command, amount: new Decimal('5000') })

    // Second attempt exceeds
    await expect(handler.handle(command)).rejects.toThrow('DEBT_LIMIT_EXCEEDED')
  })

  it('should reject cross-tenant debt attempt', async () => {
    mockRepo.findById.mockResolvedValue(null)

    const command: AddDebtCommand = {
      customerId: 'cust_123',
      tenantId: 'tenant_other',
      amount: new Decimal('500'),
      userId: 'user_1',
    }

    await expect(handler.handle(command)).rejects.toThrow('CUSTOMER_NOT_FOUND')
  })
})