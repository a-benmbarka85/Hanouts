/**
 * TDD Test Suite - Product Domain
 * Red-Green-Refactor approach following Clean Architecture
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { Decimal } from 'decimal.js'
import { Product } from './Product'

describe('Product Aggregate', () => {
  describe('Constructor', () => {
    it('should create a product with valid data', () => {
      const product = new Product({
        id: 'prod_123',
        sku: 'SKU-001',
        name: 'Coca-Cola 1.5L',
        purchasePrice: 2.50,
        salePrice: 4.50,
        stock: 100,
        tenantId: 'tenant_1',
      })

      expect(product.id).toBe('prod_123')
      expect(product.sku).toBe('SKU-001')
      expect(product.name).toBe('Coca-Cola 1.5L')
      expect(product.purchasePrice).toEqual(new Decimal('2.50'))
      expect(product.salePrice).toEqual(new Decimal('4.50'))
      expect(product.stock).toBe(100)
      expect(product.tenantId).toBe('tenant_1')
    })

    it('should generate uuid if id not provided', () => {
      const product = new Product({
        sku: 'SKU-002',
        name: 'Pepsi 1.5L',
        purchasePrice: 2.40,
        salePrice: 4.40,
        stock: 50,
        tenantId: 'tenant_1',
      })

      expect(product.id).toBeDefined()
      // UUID v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
      expect(product.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    })

    it('should normalize SKU to uppercase', () => {
      const product = new Product({
        sku: 'sku-003',
        name: 'Test Product',
        purchasePrice: 1.00,
        salePrice: 2.00,
        stock: 10,
        tenantId: 'tenant_1',
      })

      expect(product.sku).toBe('SKU-003')
    })

    it('should reject negative stock', () => {
      expect(() => {
        new Product({
          sku: 'SKU-004',
          name: 'Test Product',
          purchasePrice: 1.00,
          salePrice: 2.00,
          stock: -5,
          tenantId: 'tenant_1',
        })
      }).toThrow('STOCK_CANNOT_BE_NEGATIVE')
    })

    it('should reject empty SKU', () => {
      expect(() => {
        new Product({
          sku: '',
          name: 'Test Product',
          purchasePrice: 1.00,
          salePrice: 2.00,
          stock: 10,
          tenantId: 'tenant_1',
        })
      }).toThrow('INVALID_SKU')
    })

    it('should reject negative sale price', () => {
      expect(() => {
        new Product({
          sku: 'SKU-005',
          name: 'Test Product',
          purchasePrice: 1.00,
          salePrice: -2.00,
          stock: 10,
          tenantId: 'tenant_1',
        })
      }).toThrow('SALE_PRICE_CANNOT_BE_NEGATIVE')
    })
  })

  describe('reduceStock', () => {
    let product: Product
    beforeEach(() => {
      product = new Product({
        sku: 'SKU-006',
        name: 'Test Product',
        purchasePrice: 1.00,
        salePrice: 2.00,
        stock: 100,
        tenantId: 'tenant_1',
      })
    })

    it('should reduce stock successfully', () => {
      product.reduceStock(5)
      expect(product.stock).toBe(95)
    })

    it('should throw when insufficient stock', () => {
      expect(() => product.reduceStock(150)).toThrow('INSUFFICIENT_STOCK')
    })

    it('should throw for negative quantity', () => {
      expect(() => product.reduceStock(-5)).toThrow('QUANTITY_MUST_BE_POSITIVE')
    })

    it('should allow exact stock reduction', () => {
      product.reduceStock(100)
      expect(product.stock).toBe(0)
    })
  })

  describe('increaseStock', () => {
    let product: Product
    beforeEach(() => {
      product = new Product({
        sku: 'SKU-007',
        name: 'Test Product',
        purchasePrice: 1.00,
        salePrice: 2.00,
        stock: 50,
        tenantId: 'tenant_1',
      })
    })

    it('should increase stock successfully', () => {
      product.increaseStock(25)
      expect(product.stock).toBe(75)
    })

    it('should throw for negative quantity', () => {
      expect(() => product.increaseStock(-5)).toThrow('QUANTITY_MUST_BE_POSITIVE')
    })
  })

  describe('setStock', () => {
    let product: Product
    beforeEach(() => {
      product = new Product({
        sku: 'SKU-008',
        name: 'Test Product',
        purchasePrice: 1.00,
        salePrice: 2.00,
        stock: 50,
        tenantId: 'tenant_1',
      })
    })

    it('should set stock to valid value', () => {
      product.setStock(200)
      expect(product.stock).toBe(200)
    })

    it('should allow setting stock to zero', () => {
      product.setStock(0)
      expect(product.stock).toBe(0)
    })

    it('should throw for negative stock', () => {
      expect(() => product.setStock(-10)).toThrow('STOCK_CANNOT_BE_NEGATIVE')
    })
  })

  describe('setSalePrice', () => {
    let product: Product
    beforeEach(() => {
      product = new Product({
        sku: 'SKU-009',
        name: 'Test Product',
        purchasePrice: 1.00,
        salePrice: 2.00,
        stock: 50,
        tenantId: 'tenant_1',
      })
    })

    it('should update sale price', () => {
      product.setSalePrice(3.50)
      expect(product.salePrice).toEqual(new Decimal('3.50'))
    })

    it('should reject negative sale price', () => {
      expect(() => product.setSalePrice(-1.00)).toThrow('PRICE_MUST_BE_POSITIVE')
    })

    it('should reject zero sale price', () => {
      expect(() => product.setSalePrice(0)).toThrow('PRICE_MUST_BE_POSITIVE')
    })
  })

  describe('canSell', () => {
    let product: Product
    beforeEach(() => {
      product = new Product({
        sku: 'SKU-010',
        name: 'Test Product',
        purchasePrice: 1.00,
        salePrice: 2.00,
        stock: 10,
        tenantId: 'tenant_1',
      })
    })

    it('should return true when stock is sufficient', () => {
      expect(product.canSell(5)).toBe(true)
    })

    it('should return true when stock equals quantity', () => {
      expect(product.canSell(10)).toBe(true)
    })

    it('should return false when stock is insufficient', () => {
      expect(product.canSell(11)).toBe(false)
    })
  })
})