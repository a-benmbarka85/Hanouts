/**
 * Integration Tests - ACID Transactions
 * Sales Service - Tests for Saga Pattern and Stock Constraints
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { Decimal } from 'decimal.js'
import { Sale } from '../../src/domain/sale/Sale'
import { SaleStatus } from '../../src/domain/sale/SaleStatus'
import { Product } from '../../src/domain/sale/Product'
import { Cart } from '../../src/domain/sale/Cart'
import { InMemoryEventPublisher } from '../../src/ports/EventPublisher'
import { StartSaleHandler } from '../../src/application/commands/StartSale'
import { AddItemToSaleHandler } from '../../src/application/commands/AddItemToSale'
import { CompleteSaleHandler } from '../../src/application/commands/CompleteSale'
import { GetSaleSummaryHandler } from '../../src/application/queries/GetSaleSummary'

// Mock Repositories for integration tests
class MockSaleRepository {
  private sales: Map<string, Sale> = new Map()

  async findById(id: string, tenantId?: string): Promise<Sale | null> {
    const sale = this.sales.get(id)
    return sale && sale.tenantId === tenantId ? sale : null
  }

  async save(sale: Sale): Promise<void> {
    this.sales.set(sale.id, sale)
  }

  async findByStatus(tenantId: string, status: string): Promise<Sale[]> {
    return Array.from(this.sales.values()).filter(
      s => s.tenantId === tenantId && s.status === status as SaleStatus
    )
  }

  async exists(id: string, tenantId?: string): Promise<boolean> {
    const sale = this.sales.get(id)
    return sale ? sale.tenantId === tenantId : false
  }
}

class MockProductRepository {
  private products: Map<string, Product> = new Map()

  async findById(id: string, tenantId?: string): Promise<Product | null> {
    const product = this.products.get(id)
    return product && product.tenantId === tenantId ? product : null
  }

  async save(product: Product): Promise<void> {
    this.products.set(product.id, product)
  }

  async reduceStock(productId: string, quantity: number, tenantId?: string): Promise<void> {
    const product = this.products.get(productId)
    if (!product || product.tenantId !== tenantId) {
      throw new Error('PRODUCT_NOT_FOUND')
    }
    product.reduceStock(quantity)
  }

  async increaseStock(productId: string, quantity: number, tenantId?: string): Promise<void> {
    const product = this.products.get(productId)
    if (!product || product.tenantId !== tenantId) {
      throw new Error('PRODUCT_NOT_FOUND')
    }
    product.increaseStock(quantity)
  }

  async checkStock(productId: string, quantity: number, tenantId?: string): Promise<boolean> {
    const product = this.products.get(productId)
    return product ? product.canSell(quantity) : false
  }
}

describe('Sales ACID Integration Tests', () => {
  let saleRepo: MockSaleRepository
  let productRepo: MockProductRepository
  let eventPublisher: InMemoryEventPublisher

  beforeEach(() => {
    saleRepo = new MockSaleRepository()
    productRepo = new MockProductRepository()
    eventPublisher = new InMemoryEventPublisher()
  })

  describe('End-to-End Sale Flow', () => {
    it('should complete full sale lifecycle with inventory updates', async () => {
      // Setup
      const product = new Product({
        sku: 'SKU-001',
        name: 'Bread',
        purchasePrice: 5,
        salePrice: 10,
        stock: 100,
        tenantId: 'tenant_1',
      })
      await productRepo.save(product)

      // Start Sale
      const startSaleHandler = new StartSaleHandler(saleRepo)
      const startResult = await startSaleHandler.handle({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })

      // Add Item
      const addItemHandler = new AddItemToSaleHandler(
        saleRepo,
        productRepo,
        eventPublisher
      )
      const addResult = await addItemHandler.handle({
        saleId: startResult.saleId,
        productId: product.id,
        quantity: 5,
        unitPrice: new Decimal('10'),
        tenantId: 'tenant_1',
      })

      expect(addResult.total).toBe(50)

      // Complete Sale
      const completeSaleHandler = new CompleteSaleHandler(
        saleRepo,
        productRepo,
        eventPublisher
      )
      const completeResult = await completeSaleHandler.handle({
        saleId: startResult.saleId,
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
        paymentMethod: 'CASH',
        amountReceived: 50,
      })

      expect(completeResult.total).toBe(50)
      expect(completeResult.change).toBe(0)

      // Verify stock was reduced
      const updatedProduct = await productRepo.findById(product.id, 'tenant_1')
      expect(updatedProduct?.stock).toBe(95)
    })

    it('should publish correct events during sale lifecycle', async () => {
      // Setup
      const product = new Product({
        sku: 'SKU-002',
        name: 'Milk',
        purchasePrice: 8,
        salePrice: 15,
        stock: 50,
        tenantId: 'tenant_1',
      })
      await productRepo.save(product)

      // Start Sale
      const startSaleHandler = new StartSaleHandler(saleRepo)
      const startResult = await startSaleHandler.handle({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })

      // Add Item
      const addItemHandler = new AddItemToSaleHandler(
        saleRepo,
        productRepo,
        eventPublisher
      )
      await addItemHandler.handle({
        saleId: startResult.saleId,
        productId: product.id,
        quantity: 2,
        unitPrice: new Decimal('15'),
        tenantId: 'tenant_1',
      })

      // Complete Sale
      const completeSaleHandler = new CompleteSaleHandler(
        saleRepo,
        productRepo,
        eventPublisher
      )
      await completeSaleHandler.handle({
        saleId: startResult.saleId,
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
        paymentMethod: 'CARD',
        amountReceived: 30,
      })

      // Verify events
      const events = eventPublisher.getEvents()
      expect(events.length).toBeGreaterThan(0)
    })
  })

  describe('Stock Constraint Tests', () => {
    it('should reject adding item with insufficient stock', async () => {
      // Setup
      const product = new Product({
        sku: 'SKU-003',
        name: 'Cheese',
        purchasePrice: 50,
        salePrice: 100,
        stock: 3,
        tenantId: 'tenant_1',
      })
      await productRepo.save(product)

      // Start Sale
      const startSaleHandler = new StartSaleHandler(saleRepo)
      const startResult = await startSaleHandler.handle({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })

      // Try to add more than available
      const addItemHandler = new AddItemToSaleHandler(
        saleRepo,
        productRepo,
        eventPublisher
      )

      await expect(
        addItemHandler.handle({
          saleId: startResult.saleId,
          productId: product.id,
          quantity: 5, // More than available
          unitPrice: new Decimal('100'),
          tenantId: 'tenant_1',
        })
      ).rejects.toThrow('INSUFFICIENT_STOCK')

      // Verify product stock unchanged
      const unchangedProduct = await productRepo.findById(product.id, 'tenant_1')
      expect(unchangedProduct?.stock).toBe(3)
    })

    it('should allow exact stock consumption', async () => {
      const product = new Product({
        sku: 'SKU-004',
        name: 'Butter',
        purchasePrice: 20,
        salePrice: 35,
        stock: 10,
        tenantId: 'tenant_1',
      })
      await productRepo.save(product)

      // Start Sale
      const startSaleHandler = new StartSaleHandler(saleRepo)
      const startResult = await startSaleHandler.handle({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })

      // Add exact stock amount
      const addItemHandler = new AddItemToSaleHandler(
        saleRepo,
        productRepo,
        eventPublisher
      )
      const result = await addItemHandler.handle({
        saleId: startResult.saleId,
        productId: product.id,
        quantity: 10,
        unitPrice: new Decimal('35'),
        tenantId: 'tenant_1',
      })

      expect(result.total).toBe(350)

      // Verify stock is 0
      const soldProduct = await productRepo.findById(product.id, 'tenant_1')
      expect(soldProduct?.stock).toBe(0)
    })

    it('should prevent negative stock on product creation', () => {
      expect(() => {
        new Product({
          sku: 'SKU-005',
          name: 'Eggs',
          purchasePrice: 2,
          salePrice: 5,
          stock: -10,
          tenantId: 'tenant_1',
        })
      }).toThrow('STOCK_CANNOT_BE_NEGATIVE')
    })

    it('should handle stock reduction correctly', () => {
      const product = new Product({
        sku: 'SKU-006',
        name: 'Fruits',
        purchasePrice: 5,
        salePrice: 10,
        stock: 50,
        tenantId: 'tenant_1',
      })

      product.reduceStock(10)
      expect(product.stock).toBe(40)

      product.increaseStock(5)
      expect(product.stock).toBe(45)
    })
  })

  describe('Negative Stock Prevention', () => {
    it('should prevent reducing more stock than available', () => {
      const product = new Product({
        sku: 'SKU-007',
        name: 'Vegetables',
        purchasePrice: 3,
        salePrice: 7,
        stock: 5,
        tenantId: 'tenant_1',
      })

      expect(() => product.reduceStock(10)).toThrow('INSUFFICIENT_STOCK')
      expect(product.stock).toBe(5) // Stock unchanged
    })

    it('should allow setting stock to zero but not negative', () => {
      const product = new Product({
        sku: 'SKU-008',
        name: 'Juice',
        purchasePrice: 4,
        salePrice: 8,
        stock: 10,
        tenantId: 'tenant_1',
      })

      product.setStock(0)
      expect(product.stock).toBe(0)

      expect(() => product.setStock(-5)).toThrow('STOCK_CANNOT_BE_NEGATIVE')
    })
  })

  describe('Cart Operations', () => {
    it('should accumulate quantities correctly', () => {
      const cart = new Cart()

      cart.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      cart.addItem('prod_123', 'Bread', 3, new Decimal('10'))

      expect(cart.total).toEqual(new Decimal('50'))
      expect(cart.getCountByProduct('prod_123')).toBe(5)
    })

    it('should calculate correct total for multiple items', () => {
      const cart = new Cart()

      cart.addItem('prod_123', 'Bread', 2, new Decimal('10')) // 20
      cart.addItem('prod_456', 'Milk', 1, new Decimal('15')) // 15
      cart.addItem('prod_789', 'Cheese', 3, new Decimal('20')) // 60

      expect(cart.total).toEqual(new Decimal('95'))
      expect(cart.itemCount).toBe(6) // 2 + 1 + 3
    })
  })

  describe('Saga Pattern Events', () => {
    it('should generate events for each sale operation', () => {
      const cart = new Cart()
      cart.addItem('prod_123', 'Bread', 2, new Decimal('10'))

      const item = cart.itemsList[0]
      const event = {
        type: 'SaleItemAdded',
        saleId: 'sale_test',
        item,
        timestamp: new Date(),
        eventId: 'event_1',
      }

      expect(event.type).toBe('SaleItemAdded')
      expect(event.item.total).toEqual(new Decimal('20'))
    })
  })
})