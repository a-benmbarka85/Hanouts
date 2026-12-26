/**
 * Pytest configuration and fixtures for Customers Service tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Decimal } from 'decimal.js'
import { Customer } from '../../src/domain/customer/Customer'

// Factory functions for test data
export function createCustomer(overrides?: Partial<{
  name: string
  phone: string
  tenantId: string
  creditLimit: number
}>): Customer {
  return new Customer({
    name: overrides?.name || 'Test Customer',
    phone: overrides?.phone || '+212600000000',
   tenantId: overrides?.tenantId || 'tenant_1',
    creditLimit: overrides?.creditLimit ?? 5000,
  })
}

// Mock factories
export function createMockCustomerRepo() {
  return {
    findById: vi.fn(),
    save: vi.fn(),
    findByPhone: vi.fn(),
    findWithBalance: vi.fn(),
    getTotalDebt: vi.fn(),
    exists: vi.fn(),
  }
}

export function createMockEventPublisher() {
  return {
    publish: vi.fn(),
  }
}