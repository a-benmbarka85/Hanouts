/**
 * Pytest configuration and fixtures for Sales Service tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Decimal } from 'decimal.js'
import { Sale } from '../src/domain/sale/Sale'
import { SaleStatus } from '../src/domain/sale/SaleStatus'
import { Product } from '../src/domain/sale/Product'

// Factory functions for test data
export function createSale(overrides?: Partial<{
  tenantId: string
  cashierId: string
  customerName: string
}>): Sale {
  return new Sale({
    tenantId: overrides?.tenantId || 'tenant_1',
    cashierId: overrides?.cashierId || 'cashier_1',
    customerName: overrides?.customerName,
  })
}

export function createProduct(overrides?: Partial<{
  name: string
  sku: string
  purchasePrice: number
  salePrice: number
  stock: number
  tenantId: string
}>): Product {
  return new Product({
    name: overrides?.name || 'Test Product',
    sku: overrides?.sku || `SKU-${Math.random().toString(36).substr(2, 9)}`,
    purchasePrice: overrides?.purchasePrice ?? 5,
    salePrice: overrides?.salePrice ?? 10,
    stock: overrides?.stock ?? 100,
    tenantId: overrides?.tenantId || 'tenant_1',
  })
}

// Mock factories
export function createMockSaleRepo() {
  return {
    findById: vi.fn(),
    save: vi.fn(),
    findByStatus: vi.fn(),
    findActiveSales: vi.fn(),
    exists: vi.fn(),
  }
}

export function createMockProductRepo() {
  return {
    findById: vi.fn(),
    findBySku: vi.fn(),
    findAll: vi.fn(),
    save: vi.fn(),
    reduceStock: vi.fn(),
    increaseStock: vi.fn(),
    checkStock: vi.fn(),
  }
}

export function createMockEventPublisher() {
  return {
    publish: vi.fn(),
  }
}