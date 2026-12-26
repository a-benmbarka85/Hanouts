/**
 * Integration Tests - AddItemToSale Use Case
 * Tests stock validation and ACID behavior
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Decimal } from 'decimal.js'
import { AddItemToSaleHandler } from '../../src/application/commands/AddItemToSale'
import { Sale } from '../../src/domain/sale/Sale'
import { Product } from '../../src/domain/sale/Product'

describe('AddItemToSaleHandler', () => {
  let handler: AddItemToSaleHandler
  let mockSaleRepo: any
  let mockProductRepo: any
  let mockEventPublisher: any

  beforeEach(() => {
    mockSaleRepo = {
      findById: vi.fn(),
      save: vi.fn(),
    }
    mockProductRepo = {
      findById: vi.fn(),
      reduceStock: vi.fn(),
    }
    mockEventPublisher = {
      publish: vi.fn(),
    }
    handler = new AddItemToSaleHandler(
      mockSaleRepo,
      mockProductRepo,
      mockEventPublisher
    )
  })

  it('should add item successfully', async () => {
    const sale = new Sale({
      tenantId: 'tenant_1',
      cashierId: 'cashier_1',
    })

    const product = new Product({
      name: 'Bread',
      sku: 'SKU-001',
      purchasePrice: 5,
      salePrice: 10,
      stock: 100,
      tenantId: 'tenant_1',
    })

    mockSaleRepo.findById.mockResolvedValue(sale)
    mockProductRepo.findById.mockResolvedValue(product)

    const command = {
      saleId: sale.id,
      productId: product.id,
      quantity: 5,
      unitPrice: new Decimal('10'),
      tenantId: 'tenant_1',
    }

    const result = await handler.handle(command)

    expect(result.total).toBe(50)
    expect(result.itemCount).toBe(5)
    expect(mockProductRepo.reduceStock).toHaveBeenCalled()
    expect(mockEventPublisher.publish).toHaveBeenCalled()
  })

  it('should reject when sale not found', async () => {
    mockSaleRepo.findById.mockResolvedValue(null)

    const command = {
      saleId: 'sale_not_found',
      productId: 'product_1',
      quantity: 5,
      unitPrice: new Decimal('10'),
      tenantId: 'tenant_1',
    }

    await expect(handler.handle(command)).rejects.toThrow('SALE_NOT_FOUND')
  })

  it('should reject when product not found', async () => {
    const sale = new Sale({
      tenantId: 'tenant_1',
      cashierId: 'cashier_1',
    })
    mockSaleRepo.findById.mockResolvedValue(sale)
    mockProductRepo.findById.mockResolvedValue(null)

    const command = {
      saleId: sale.id,
      productId: 'product_not_found',
      quantity: 5,
      unitPrice: new Decimal('10'),
      tenantId: 'tenant_1',
    }

    await expect(handler.handle(command)).rejects.toThrow('PRODUCT_NOT_FOUND')
  })

  it('should reject when insufficient stock', async () => {
    const sale = new Sale({
      tenantId: 'tenant_1',
      cashierId: 'cashier_1',
    })

    const product = new Product({
      name: 'Bread',
      sku: 'SKU-001',
      purchasePrice: 5,
      salePrice: 10,
      stock: 3,
      tenantId: 'tenant_1',
    })

    mockSaleRepo.findById.mockResolvedValue(sale)
    mockProductRepo.findById.mockResolvedValue(product)

    const command = {
      saleId: sale.id,
      productId: product.id,
      quantity: 5, // More than available
      unitPrice: new Decimal('10'),
      tenantId: 'tenant_1',
    }

    await expect(handler.handle(command)).rejects.toThrow('INSUFFICIENT_STOCK')

    // Should NOT call reduceStock
    expect(mockProductRepo.reduceStock).not.toHaveBeenCalled()
  })
})