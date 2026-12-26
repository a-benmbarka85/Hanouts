/**
 * TDD Test Suite - Sale Aggregate
 * Red-Green-Refactor approach following Clean Architecture
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { Decimal } from 'decimal.js'
import { Sale } from './Sale'
import { SaleStatus } from './SaleStatus'

describe('Sale Aggregate', () => {
  describe('Constructor', () => {
    it('should create a sale in CREATED status', () => {
      const sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })

      expect(sale.id).toBeDefined()
      expect(sale.tenantId).toBe('tenant_1')
      expect(sale.cashierId).toBe('cashier_1')
      expect(sale.status).toBe(SaleStatus.CREATED)
      expect(sale.total).toEqual(new Decimal('0'))
      expect(sale.createdAt).toBeInstanceOf(Date)
    })

    it('should accept optional customer name', () => {
      const sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
        customerName: 'Customer 123',
      })

      expect(sale.id).toBeDefined()
    })
  })

  describe('addItem', () => {
    let sale: Sale

    beforeEach(() => {
      sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })
    })

    it('should add item and transition to IN_PROGRESS', () => {
      const event = sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))

      expect(event.type).toBe('SaleItemAdded')
      expect(sale.status).toBe(SaleStatus.IN_PROGRESS)
      expect(sale.total).toEqual(new Decimal('20'))
      expect(sale.itemCount).toBe(2)
    })

    it('should accumulate items of same product', () => {
      sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      sale.addItem('prod_123', 'Bread', 3, new Decimal('10'))

      expect(sale.total).toEqual(new Decimal('50'))
      expect(sale.itemCount).toBe(5)
    })

    it('should add different products', () => {
      sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      sale.addItem('prod_456', 'Milk', 1, new Decimal('15'))

      expect(sale.total).toEqual(new Decimal('35'))
      expect(sale.itemCount).toBe(3)
    })

    it('should throw when sale is completed', () => {
      sale.addItem('prod_123', 'Bread', 1, new Decimal('10'))
      sale.complete('cashier_1')

      expect(() => sale.addItem('prod_456', 'Milk', 1, new Decimal('15'))).toThrow(
        'SALE_NOT_ACTIVE'
      )
    })

    it('should throw for negative quantity', () => {
      expect(() => sale.addItem('prod_123', 'Bread', -1, new Decimal('10'))).toThrow(
        'QUANTITY_MUST_BE_POSITIVE'
      )
    })

    it('should throw for zero quantity', () => {
      expect(() => sale.addItem('prod_123', 'Bread', 0, new Decimal('10'))).toThrow(
        'QUANTITY_MUST_BE_POSITIVE'
      )
    })

    it('should accept numeric unit price', () => {
      const event = sale.addItem('prod_123', 'Bread', 1, 10)

      expect(event.item.unitPrice).toEqual(new Decimal('10'))
    })

    it('should accept string unit price', () => {
      const event = sale.addItem('prod_123', 'Bread', 1, '10.50')

      expect(event.item.unitPrice).toEqual(new Decimal('10.50'))
    })
  })

  describe('removeItem', () => {
    let sale: Sale

    beforeEach(() => {
      sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })
      sale.addItem('prod_123', 'Bread', 5, new Decimal('10'))
    })

    it('should remove item by productId', () => {
      const event = sale.removeItem('prod_123')

      expect(event.type).toBe('ItemRemoved')
      expect(event.productId).toBe('prod_123')
      expect(event.quantity).toBe(5)
      expect(sale.itemsList).toHaveLength(0)
    })

    it('should throw for non-existent item', () => {
      expect(() => sale.removeItem('prod_999')).toThrow('ITEM_NOT_FOUND')
    })

    it('should transition to CREATED when last item removed', () => {
      sale.removeItem('prod_123')

      expect(sale.status).toBe(SaleStatus.CREATED)
    })
  })

  describe('complete', () => {
    let sale: Sale

    beforeEach(() => {
      sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })
      sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))
    })

    it('should complete sale with correct total', () => {
      const event = sale.complete('cashier_1')

      expect(event.type).toBe('SaleCompleted')
      expect(event.total).toEqual(new Decimal('20'))
      expect(event.itemCount).toBe(2)
      expect(sale.status).toBe(SaleStatus.COMPLETED)
    })

    it('should throw when sale not in progress (empty sale)', () => {
      const emptySale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })

      // Empty sale in CREATED status cannot be completed
      expect(() => emptySale.complete('cashier_1')).toThrow('SALE_NOT_IN_PROGRESS')
    })

    it('should throw when sale already completed', () => {
      sale.complete('cashier_1')

      expect(() => sale.complete('cashier_1')).toThrow('SALE_NOT_IN_PROGRESS')
    })
  })

  describe('cancel', () => {
    let sale: Sale

    beforeEach(() => {
      sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })
      sale.addItem('prod_123', 'Bread', 1, new Decimal('10'))
    })

    it('should cancel sale before completion', () => {
      const event = sale.cancel('customer changed mind')

      expect(event.type).toBe('SaleCancelled')
      expect(sale.status).toBe(SaleStatus.CANCELLED)
    })

    it('should throw when sale is completed', () => {
      sale.complete('cashier_1')

      expect(() => sale.cancel('test')).toThrow('SALE_CANNOT_BE_CANCELLED')
    })

    it('should throw when sale is already cancelled', () => {
      sale.cancel('reason 1')

      expect(() => sale.cancel('reason 2')).toThrow('SALE_CANNOT_BE_CANCELLED')
    })
  })

  describe('hasItems', () => {
    it('should return false for new sale', () => {
      const sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })

      expect(sale.hasItems()).toBe(false)
    })

    it('should return true when items added', () => {
      const sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })
      sale.addItem('prod_123', 'Bread', 1, new Decimal('10'))

      expect(sale.hasItems()).toBe(true)
    })
  })
})