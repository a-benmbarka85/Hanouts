/**
 * TDD Test Suite - Product Domain
 * Red-Green-Refactor approach following Clean Architecture
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { Decimal } from 'decimal.js'
import { Product } from '../../src/domain/sale/Product'

describe('Product Aggregate', () => {
  describe('Constructor', () => {
    it('should create a product with valid data', () => {
      const product = new Product({
        name: 'Bread',
        sku: 'SKU-001',
        purchasePrice: 5,
        salePrice: 10,
        stock: 100,
        tenantId: 'tenant_1',
      })

      expect(product.id).toBeDefined()
      expect(product.name).toBe('Bread')
      expect(product.sku).toBe('SKU-001')
      expect(product.purchasePrice).toEqual(new Decimal('5'))
      expect(product.salePrice).toEqual(new Decimal('10'))
      expect(product.stock).toBe(100)
      expect(product.tenantId).toBe('tenant_1')
    })

    it('should auto-generate UUID if id not provided', () => {
      const product = new Product({
        name: 'Bread',
        sku: 'SKU-001',
        purchasePrice: 5,
        salePrice: 10,
        stock: 100,
        tenantId: 'tenant_1',
      })

      expect(product.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    })

    it('should reject negative stock', () => {
      expect(() => {
        new Product({
          name: 'Bread',
          sku: 'SKU-001',
          purchasePrice: 5,
          salePrice: 10,
          stock: -10,
          tenantId: 'tenant_1',
        })
      }).toThrow('STOCK_CANNOT_BE_NEGATIVE')
    })
  })

  describe('canSell', () => {
    let product: Product
    beforeEach(() => {
      product = new Product({
        name: 'Bread',
        sku: 'SKU-001',
        purchasePrice: 5,
        salePrice: 10,
        stock: 50,
        tenantId: 'tenant_1',
      })
    })

    it('should return true when stock is sufficient', () => {
      expect(product.canSell(40)).toBe(true)
    })

    it('should return false when stock is insufficient', () => {
      expect(product.canSell(60)).toBe(false)
    })

    it('should return true when stock equals quantity', () => {
      expect(product.canSell(50)).toBe(true)
    })
  })

  describe('reduceStock', () => {
    let product: Product
    beforeEach(() => {
      product = new Product({
        name: 'Bread',
        sku: 'SKU-001',
        purchasePrice: 5,
        salePrice: 10,
        stock: 50,
        tenantId: 'tenant_1',
      }
    })

    it('should reduce stock by valid quantity', () => {
      product.reduceStock(10)
      expect(product.stock).toBe(40)
    })

    it('should throw when insufficient stock', () => {
      expect(() => product.reduceStock(60)).toThrow('INSUFFICIENT_STOCK')
      // Stock unchanged
      expect(product.stock).toBe(50)
    })

    it('should reduce stock to zero', () => {
      product.reduceStock(50)
      expect(product.stock).toBe(0)
    })
  })

  describe('increaseStock', () => {
    let product: Product
    beforeEach(() => {
      product = new Product({
        name: 'Bread',
        sku: 'SKU-001',
        purchasePrice: 5,
        salePrice: 10,
        stock: 50,
        tenantId: 'tenant_1',
      })
    })

    it('should increase stock by valid quantity', () => {
      product.increaseStock(20)
      expect(product.stock).toBe(70)
    })

    it('should add to existing stock', () => {
      product.increaseStock(10)
      product.increaseStock(15)
      expect(product.stock).toBe(75)
    })
  })

  describe('setSalePrice', () => {
    let product: Product
    beforeEach(() => {
      product = new Product({
        name: 'Bread',
        sku: 'SKU-001',
        purchasePrice: 5,
        salePrice: 10,
        stock: 50,
        tenantId: 'tenant_1',
      })
    })

    it('should update sale price', () => {
      product.setSalePrice(12)
      expect(product.salePrice).toEqual(new Decimal('12'))
    })

    it('should accept Decimal input', () => {
      product.setSalePrice(new Decimal('15.5'))
      expect(product.salePrice).toEqual(new Decimal('15.5'))
    })

    it('should reject negative price', () => {
      expect(() => product.setSalePrice(-5)).toThrow('PRICE_MUST_BE_POSITIVE')
      expect(() => product.setSalePrice(0)).toThrow('PRICE_MUST_BE_POSITIVE')
    })
  })
})