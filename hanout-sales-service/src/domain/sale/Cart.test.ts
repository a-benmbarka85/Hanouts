/**
 * TDD Test Suite - Cart Entity
 * Red-Green-Refactor approach following Clean Architecture
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { Decimal } from 'decimal.js'
import { Cart } from './Cart'

describe('Cart Entity', () => {
  describe('Constructor', () => {
    it('should create empty cart', () => {
      const cart = new Cart()

      expect(cart.isEmpty()).toBe(true)
      expect(cart.itemCount).toBe(0)
      expect(cart.total).toEqual(new Decimal('0'))
    })
  })

  describe('addItem', () => {
    let cart: Cart

    beforeEach(() => {
      cart = new Cart()
    })

    it('should add item successfully', () => {
      cart.addItem('prod_123', 'Bread', 2, new Decimal('10'))

      expect(cart.hasItem('prod_123')).toBe(true)
      expect(cart.total).toEqual(new Decimal('20'))
      expect(cart.getCountByProduct('prod_123')).toBe(2)
    })

    it('should accumulate quantity for same product', () => {
      cart.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      cart.addItem('prod_123', 'Bread', 3, new Decimal('10'))

      expect(cart.getCountByProduct('prod_123')).toBe(5)
      expect(cart.total).toEqual(new Decimal('50'))
    })

    it('should add multiple products', () => {
      cart.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      cart.addItem('prod_456', 'Milk', 1, new Decimal('15'))

      expect(cart.itemsList).toHaveLength(2)
      expect(cart.total).toEqual(new Decimal('35'))
    })

    it('should reject negative quantity', () => {
      expect(() => cart.addItem('prod_123', 'Bread', -1, new Decimal('10'))).toThrow(
        'QUANTITY_MUST_BE_POSITIVE'
      )
    })

    it('should reject zero quantity', () => {
      expect(() => cart.addItem('prod_123', 'Bread', 0, new Decimal('10'))).toThrow(
        'QUANTITY_MUST_BE_POSITIVE'
      )
    })

    it('should reject zero or negative price', () => {
      expect(() => cart.addItem('prod_123', 'Bread', 1, new Decimal('0'))).toThrow(
        'PRICE_MUST_BE_POSITIVE'
      )
      expect(() =>
        cart.addItem('prod_123', 'Bread', 1, new Decimal('-10'))
      ).toThrow('PRICE_MUST_BE_POSITIVE')
    })

    it('should accept numeric price', () => {
      cart.addItem('prod_123', 'Bread', 1, 10)

      expect(cart.total).toEqual(new Decimal('10'))
    })

    it('should accept string price', () => {
      cart.addItem('prod_123', 'Bread', 1, '10.50')

      expect(cart.total).toEqual(new Decimal('10.50'))
    })
  })

  describe('removeItem', () => {
    let cart: Cart

    beforeEach(() => {
      cart = new Cart()
      cart.addItem('prod_123', 'Bread', 5, new Decimal('10'))
    })

    it('should remove entire item', () => {
      cart.removeItem('prod_123')

      expect(cart.hasItem('prod_123')).toBe(false)
      expect(cart.isEmpty()).toBe(true)
    })

    it('should remove partial quantity', () => {
      cart.removeItem('prod_123', 2)

      expect(cart.getCountByProduct('prod_123')).toBe(3)
      expect(cart.total).toEqual(new Decimal('30'))
    })

    it('should remove entire item when quantity >= original', () => {
      cart.removeItem('prod_123', 5)

      expect(cart.isEmpty()).toBe(true)
    })

    it('should throw for non-existent item', () => {
      expect(() => cart.removeItem('prod_999')).toThrow('ITEM_NOT_FOUND')
    })

    it('should throw for negative quantity', () => {
      expect(() => cart.removeItem('prod_123', -1)).toThrow(
        'QUANTITY_MUST_BE_POSITIVE'
      )
    })
  })

  describe('updateQuantity', () => {
    let cart: Cart

    beforeEach(() => {
      cart = new Cart()
      cart.addItem('prod_123', 'Bread', 5, new Decimal('10'))
    })

    it('should update item quantity', () => {
      cart.updateQuantity('prod_123', 3)

      expect(cart.getCountByProduct('prod_123')).toBe(3)
      expect(cart.total).toEqual(new Decimal('30'))
    })

    it('should remove item when quantity set to 0 or less', () => {
      cart.updateQuantity('prod_123', 0)

      expect(cart.isEmpty()).toBe(true)
    })

    it('should throw for non-existent item', () => {
      expect(() => cart.updateQuantity('prod_999', 3)).toThrow('ITEM_NOT_FOUND')
    })
  })

  describe('clear', () => {
    it('should clear all items', () => {
      const cart = new Cart()
      cart.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      cart.addItem('prod_456', 'Milk', 1, new Decimal('15'))

      cart.clear()

      expect(cart.isEmpty()).toBe(true)
      expect(cart.itemCount).toBe(0)
      expect(cart.total).toEqual(new Decimal('0'))
    })
  })

  describe('getters', () => {
    it('should return correct itemCount', () => {
      const cart = new Cart()
      cart.addItem('prod_123', 'Bread', 2, new Decimal('10'))
      cart.addItem('prod_456', 'Milk', 3, new Decimal('15'))

      expect(cart.itemCount).toBe(5) // 2 + 3
    })

    it('should return correct total', () => {
      const cart = new Cart()
      cart.addItem('prod_123', 'Bread', 2, new Decimal('10')) // 20
      cart.addItem('prod_456', 'Milk', 3, new Decimal('15')) // 45

      expect(cart.total).toEqual(new Decimal('65'))
    })

    it('should return correct itemsList', () => {
      const cart = new Cart()
      cart.addItem('prod_123', 'Bread', 2, new Decimal('10'))

      const items = cart.itemsList

      expect(items).toHaveLength(1)
      expect(items[0].productId).toBe('prod_123')
      expect(items[0].productName).toBe('Bread')
      expect(items[0].quantity).toBe(2)
      expect(items[0].unitPrice).toEqual(new Decimal('10'))
      expect(items[0].total).toEqual(new Decimal('20'))
    })
  })
})