/**
 * Integration Tests - Sale Use Cases
 * TDD Red-Green-Refactor approach
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Decimal } from 'decimal.js'
import { StartSaleHandler } from '../../src/application/commands/StartSale'
import { CompleteSaleHandler } from '../../src/application/commands/CompleteSale'
import { Sale } from '../../src/domain/sale/Sale'
import { SaleStatus } from '../../src/domain/sale/SaleStatus'

// Mock repositories
const createMockSaleRepo = () => ({
  findById: vi.fn(),
  save: vi.fn(),
})

const createMockProductRepo = () => ({
  findById: vi.fn(),
  reduceStock: vi.fn(),
})

const createMockEventPublisher = () => ({
  publish: vi.fn(),
})

describe('StartSaleHandler', () => {
  let handler: StartSaleHandler
  let mockRepo: any

  beforeEach(() => {
    mockRepo = createMockSaleRepo()
    handler = new StartSaleHandler(mockRepo)
  })

  it('should create a new sale', async () => {
    const command = {
      tenantId: 'tenant_1',
      cashierId: 'cashier_1',
    }

    const result = await handler.handle(command)

    expect(result.saleId).toBeDefined()
    expect(result.status).toBe(SaleStatus.CREATED)
    expect(mockRepo.save).toHaveBeenCalled()
  })
})

describe('CompleteSaleHandler', () => {
  let handler: CompleteSaleHandler
  let mockSaleRepo: any
  let mockProductRepo: any
  let mockEventPublisher: any

  beforeEach(() => {
    mockSaleRepo = createMockSaleRepo()
    mockProductRepo = createMockProductRepo()
    mockEventPublisher = createMockEventPublisher()
    handler = new CompleteSaleHandler(mockSaleRepo, mockProductRepo, mockEventPublisher)
  })

  it('should complete sale with correct total', async () => {
    const sale = new Sale({
      tenantId: 'tenant_1',
      cashierId: 'cashier_1',
    })
    sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))

    mockSaleRepo.findById.mockResolvedValue(sale)

    const command = {
      saleId: sale.id,
      tenantId: 'tenant_1',
      cashierId: 'cashier_1',
      paymentMethod: 'CASH' as const,
      amountReceived: 25, // 20 total, 5 change
    }

    const result = await handler.handle(command)

    expect(result.saleId).toBe(sale.id)
    expect(result.total).toBe(20)
    expect(result.change).toBe(5)
    expect(mockEventPublisher.publish).toHaveBeenCalled()
  })

  it('should calculate correct change', async () => {
    const sale = new Sale({
      tenantId: 'tenant_1',
      cashierId: 'cashier_1',
    })
    sale.addItem('prod_123', 'Milk', 1, new Decimal('15'))

    mockSaleRepo.findById.mockResolvedValue(sale)

    const command = {
      saleId: sale.id,
      tenantId: 'tenant_1',
      cashierId: 'cashier_1',
      paymentMethod: 'CASH' as const,
      amountReceived: 20, // 15 total, 5 change
    }

    const result = await handler.handle(command)

    expect(result.change).toBe(5)
  })
})