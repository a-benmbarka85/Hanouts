/**
 * TDD Test Suite - MakePayment Command
 * Red-Green-Refactor approach following Clean Architecture
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Decimal } from 'decimal.js'
import { MakePaymentHandler, MakePaymentCommand } from '../MakePayment'
import { Customer } from '../../../domain/customer/Customer'
import { InMemoryEventPublisher } from '../../../ports/EventPublisher'
import { z } from 'zod'

// Mock repository
const createMockRepository = () => ({
  findById: vi.fn(),
  save: vi.fn(),
})

describe('MakePaymentHandler', () => {
  let handler: MakePaymentHandler
  let mockRepo: any
  let eventPublisher: InMemoryEventPublisher

  beforeEach(() => {
    mockRepo = createMockRepository()
    eventPublisher = new InMemoryEventPublisher()
    handler = new MakePaymentHandler(mockRepo, eventPublisher)
  })

  it('should process valid payment successfully', async () => {
    const customer = new Customer({
      id: 'cust_123',
      name: 'Test Customer',
      phone: '+212600000000',
      tenantId: 'tenant_1',
      creditLimit: 5000,
    })
    customer.addDebt(new Decimal('1000'))

    mockRepo.findById.mockResolvedValue(customer)

    const command: MakePaymentCommand = {
      customerId: 'cust_123',
      tenantId: 'tenant_1',
      amount: new Decimal('250'),
      method: 'CASH',
      userId: 'user_1',
    }

    const result = await handler.handle(command)

    expect(result.customerId).toBe('cust_123')
    expect(result.remainingDebt).toBe(750)
    expect(mockRepo.save).toHaveBeenCalledWith(customer)
    expect(eventPublisher.getEvents()).toHaveLength(1)
  })

  it('should reject payment exceeding debt', async () => {
    const customer = new Customer({
      id: 'cust_123',
      name: 'Test Customer',
      phone: '+212600000000',
      tenantId: 'tenant_1',
      creditLimit: 5000,
    })
    customer.addDebt(new Decimal('1000'))

    mockRepo.findById.mockResolvedValue(customer)

    const command: MakePaymentCommand = {
      customerId: 'cust_123',
      tenantId: 'tenant_1',
      amount: new Decimal('1500'),
      method: 'CASH',
      userId: 'user_1',
    }

    await expect(handler.handle(command)).rejects.toThrow('PAYMENT_EXCEEDS_DEBT')
  })

  it('should reject payment to non-existent customer', async () => {
    mockRepo.findById.mockResolvedValue(null)

    const command: MakePaymentCommand = {
      customerId: 'cust_not_found',
      tenantId: 'tenant_1',
      amount: new Decimal('100'),
      method: 'CASH',
      userId: 'user_1',
    }

    await expect(handler.handle(command)).rejects.toThrow('CUSTOMER_NOT_FOUND')
  })

  it('should reject cross-tenant payment attempt', async () => {
    const customer = new Customer({
      id: 'cust_123',
      name: 'Test Customer',
      phone: '+212600000000',
      tenantId: 'tenant_1',
      creditLimit: 5000,
    })

    mockRepo.findById.mockResolvedValue(customer)

    const command: MakePaymentCommand = {
      customerId: 'cust_123',
      tenantId: 'tenant_other',
      amount: new Decimal('100'),
      method: 'CASH',
      userId: 'user_1',
    }

    // findById should return null when tenant doesn't match
    mockRepo.findById.mockResolvedValue(null)

    await expect(handler.handle(command)).rejects.toThrow('CUSTOMER_NOT_FOUND')
  })

  it('should handle full debt payment', async () => {
    const customer = new Customer({
      id: 'cust_123',
      name: 'Test Customer',
      phone: '+212600000000',
      tenantId: 'tenant_1',
      creditLimit: 5000,
    })
    customer.addDebt(new Decimal('1000'))

    mockRepo.findById.mockResolvedValue(customer)

    const command: MakePaymentCommand = {
      customerId: 'cust_123',
      tenantId: 'tenant_1',
      amount: new Decimal('1000'), // Full debt
      method: 'CARD',
      userId: 'user_1',
    }

    const result = await handler.handle(command)

    expect(result.remainingDebt).toBe(0)
    expect(customer.currentDebt).toEqual(new Decimal('0'))
  })

  it('should publish payment event', async () => {
    const customer = new Customer({
      id: 'cust_123',
      name: 'Test Customer',
      phone: '+212600000000',
      tenantId: 'tenant_1',
      creditLimit: 5000,
    })
    customer.addDebt(new Decimal('500'))

    mockRepo.findById.mockResolvedValue(customer)

    const command: MakePaymentCommand = {
      customerId: 'cust_123',
      tenantId: 'tenant_1',
      amount: new Decimal('500'),
      method: 'MOBILE',
      userId: 'user_1',
    }

    await handler.handle(command)

    const events = eventPublisher.getEvents()
    expect(events).toHaveLength(1)
    expect(events[0].type).toBe('PaymentMade')
    expect(events[0].aggregateId).toBe('cust_123')
    expect(events[0].amount).toEqual(new Decimal('500'))
  })
})