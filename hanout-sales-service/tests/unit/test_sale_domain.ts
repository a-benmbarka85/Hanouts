/**
 * TDD Test Suite - Sale Domain
 * Red-Green-Refactor approach following Clean Architecture
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { Decimal } from 'decimal.js'
import { Sale } from '../../src/domain/sale/Sale'
import { SaleStatus } from '../../src/domain/sale/SaleStatus'

describe('Sale Aggregate', () => {
  describe('Constructor', () => {
    it('should create a sale in CREATED status', () => {
      const sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
        customerName: 'Ahmed Benmbarka',
      })

      expect(sale.id).toBeDefined()
      expect(sale.tenantId).toBe('tenant_1')
      expect(sale.cashierId).toBe('cashier_1')
      expect(sale.status).toBe(SaleStatus.CREATED)
      expect(sale.total).toEqual(new Decimal('0'))
      expect(sale.itemCount).toBe(0)
    })

    it('should accept optional customer name', () => {
      const sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
        customerName: 'Customer Name',
      })

      // Customer name stored but not exposed in public interface
      expect(sale).toBeDefined()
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
      expect(event.item.productId).toBe('prod_123')
      expect(sale.status).toBe(SaleStatus.IN_PROGRESS)
      expect(sale.total).toEqual(new Decimal('20'))
      expect(sale.itemCount).toBe(2)
    })

    it('should accumulate items in same sale', () => {
      sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      sale.addItem('prod_456', 'Milk', 1, new Decimal('15'))

      expect(sale.total).toEqual(new Decimal('35'))
      expect(sale.itemCount).toBe(3) // 2 + 1
    })

    it('should combine same product items', () => {
      sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      sale.addItem('prod_123', 'Bread', 3, new Decimal('10'))

      expect(sale.total).toEqual(new Decimal('50'))
      expect(sale.itemCount).toBe(5)
    })

    it('should reject adding to completed sale', () => {
      sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      sale.complete('cashier_1')

      expect(() => sale.addItem('prod_456', 'Milk', 1, new Decimal('15')))
        .toThrow('SALE_NOT_ACTIVE')
    })
  })

  describe('removeItem', () => {
    let sale: Sale

    beforeEach(() => {
      sale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })
      sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      sale.addItem('prod_456', 'Milk', 1, new Decimal('15'))
    })

    it('should remove item', () => {
      const event = sale.removeItem('prod_123')

      expect(event.type).toBe('ItemRemoved')
      expect(event.productId).toBe('prod_123')
      expect(event.quantity).toBe(2)
      expect(sale.total).toEqual(new Decimal('15'))
      expect(sale.itemCount).toBe(1)
    })

    it('should reject removing non-existent item', () => {
      expect(() => sale.removeItem('prod_999')).toThrow('ITEM_NOT_FOUND')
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

    it('should reject completing empty sale', () => {
      const emptySale = new Sale({
        tenantId: 'tenant_1',
        cashierId: 'cashier_1',
      })

      expect(() => emptySale.complete('cashier_1')).toThrow('EMPTY_SALE')
    })

    it('should reject completing already completed sale', () => {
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
      sale.addItem('prod_123', 'Bread', 2, new Decimal('10'))
    })

    it('should cancel sale before completion', () => {
      const event = sale.cancel('customer changed mind')

      expect(event.type).toBe('SaleCancelled')
      expect(sale.status).toBe(SaleStatus.CANCELLED)
    })

    it('should reject cancelling completed sale', () => {
      sale.complete('cashier_1')

      expect(() => sale.cancel('test')).toThrow('SALE_CANNOT_BE_CANCELLED')
    })
  })
})