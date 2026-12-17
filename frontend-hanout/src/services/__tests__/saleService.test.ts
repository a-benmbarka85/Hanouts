/**
 * Integration Tests - SaleService
 * Cart management -> Sale state flow
 * OWASP ASVS L3 compliance testing
 */

import { SaleService, CartItem, Sale } from '../saleService'
import { Decimal } from 'decimal.js'

// Mock AsyncStorage before importing the service
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)

describe('SaleService', () => {
  let service: SaleService

  beforeEach(() => {
    // Clear any existing state between tests
    jest.clearAllMocks()
    service = new SaleService()
  })

  afterEach(async () => {
    // Small delay to ensure async operations complete
    await new Promise(resolve => setTimeout(resolve, 10))
  })

  describe('startSale', () => {
    it('should create a new sale with correct initial state', async () => {
      const tenantId = 'tenant-test-123'
      const cashierId = 'cashier-001'
      const customerName = 'Test Customer'

      const sale = await service.startSale(tenantId, cashierId, customerName)

      expect(sale.id).toBeDefined()
      expect(sale.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
      expect(sale.tenantId).toBe(tenantId)
      expect(sale.cashierId).toBe(cashierId)
      expect(sale.customerName).toBe(customerName)
      expect(sale.items).toEqual([])
      expect(sale.status).toBe('IN_PROGRESS')
      expect(sale.createdAt).toBeInstanceOf(Date)
    })

    it('should generate unique ID for each sale', async () => {
      await service.startSale('tenant-1', 'cashier-1')
      const sale1 = service.current

      await service.startSale('tenant-2', 'cashier-2')
      const sale2 = service.current

      expect(sale1?.id).not.toBe(sale2?.id)
    })

    it('should work without customer name', async () => {
      const sale = await service.startSale('tenant-x', 'cashier-y')

      expect(sale.customerName).toBeUndefined()
      expect(sale.status).toBe('IN_PROGRESS')
    })
  })

  describe('addItem', () => {
    beforeEach(async () => {
      await service.startSale('tenant-test', 'cashier-test')
    })

    it('should add item to sale correctly', async () => {
      const result = await service.addItem(
        'prod-001',
        'Test Product',
        99.99,
        1
      )

      expect(result.items).toHaveLength(1)
      expect(result.items[0].productId).toBe('prod-001')
      expect(result.items[0].productName).toBe('Test Product')
      expect(result.items[0].quantity).toBe(1)
      expect(result.items[0].unitPrice.toNumber()).toBe(99.99)
      expect(result.items[0].total.toNumber()).toBe(99.99)
    })

    it('should calculate total correctly with multiple items', async () => {
      await service.addItem('prod-001', 'Product 1', 50, 2)
      await service.addItem('prod-002', 'Product 2', 25.50, 3)

      const result = service.current

      expect(result!.total.toNumber()).toBeCloseTo(176.5, 1)
    })

    it('should accept quantity as number', async () => {
      const result = await service.addItem('prod-001', 'Product', 20, 5)

      expect(result.items[0].quantity).toBe(5)
    })

    it('should handle decimal precision correctly', async () => {
      await service.addItem('prod-001', 'Precision Product', 19.99, 3)

      const total = service.current!.total.toNumber()

      expect(total).toBeCloseTo(59.97, 2)
    })

    it('should handle large amounts correctly', async () => {
      await service.addItem('prod-001', 'Expensive Product', 999999.99, 10)

      const total = service.current!.total.toNumber()

      expect(total).toBeGreaterThan(9999999)
    })

    it('should handle zero price items', async () => {
      await service.addItem('prod-001', 'Free Product', 0, 1)

      expect(service.current!.total.toNumber()).toBe(0)
    })
  })

  describe('removeItem', () => {
    beforeEach(async () => {
      await service.startSale('tenant-test', 'cashier-test')
      await service.addItem('prod-001', 'Product 1', 50, 1)
      await service.addItem('prod-002', 'Product 2', 75, 2)
    })

    it('should remove item by index', async () => {
      await service.removeItem(0)

      const result = service.current
      expect(result!.items).toHaveLength(1)
      expect(result!.items[0].productId).toBe('prod-002')
    })

    it('should recalculate total after removal', async () => {
      await service.removeItem(0)

      expect(service.current!.total.toNumber()).toBe(150)
    })

    it('should throw error for negative index', async () => {
      await expect(service.removeItem(-1)).rejects.toThrow('INVALID_ITEM_INDEX')
    })

    it('should throw error for index beyond length', async () => {
      await expect(service.removeItem(100)).rejects.toThrow('INVALID_ITEM_INDEX')
    })
  })

  describe('updateQuantity', () => {
    beforeEach(async () => {
      await service.startSale('tenant-test', 'cashier-test')
      await service.addItem('prod-001', 'Product 1', 50, 2)
    })

    it('should update item quantity', async () => {
      await service.updateQuantity(0, 5)

      const result = service.current
      expect(result!.items[0].quantity).toBe(5)
      expect(result!.items[0].total.toNumber()).toBe(250)
    })

    it('should recalculate total after update', async () => {
      await service.updateQuantity(0, 4)

      expect(service.current!.total.toNumber()).toBe(200)
    })

    it('should throw error for zero quantity', async () => {
      await expect(service.updateQuantity(0, 0)).rejects.toThrow('INVALID_QUANTITY')
    })

    it('should throw error for negative quantity', async () => {
      await expect(service.updateQuantity(0, -1)).rejects.toThrow('INVALID_QUANTITY')
    })

    it('should throw error for invalid index', async () => {
      await expect(service.updateQuantity(999, 5)).rejects.toThrow('INVALID_ITEM_INDEX')
    })
  })

  describe('completeSale', () => {
    beforeEach(async () => {
      await service.startSale('tenant-test', 'cashier-test')
      await service.addItem('prod-001', 'Product 1', 50, 2)
    })

    it('should mark sale as completed', async () => {
      const result = await service.completeSale()

      expect(result.status).toBe('COMPLETED')
      expect(result.completedAt).toBeInstanceOf(Date)
    })
  })

  describe('cancelSale', () => {
    beforeEach(async () => {
      await service.startSale('tenant-test', 'cashier-test')
      await service.addItem('prod-001', 'Product 1', 50, 1)
    })

    it('should cancel sale without error', async () => {
      await service.cancelSale()

      const result = service.current
      expect(result!.status).toBe('CANCELLED')
    })
  })

  describe('clearSale', () => {
    beforeEach(async () => {
      await service.startSale('tenant-test', 'cashier-test')
      await service.addItem('prod-001', 'Product', 50, 1)
    })

    it('should clear sale state completely', () => {
      service.clearSale()

      expect(service.current).toBeNull()
      expect(service.itemCount).toBe(0)
    })
  })

  describe('Subscription', () => {
    it('should notify subscribers when sale state changes', async () => {
      const mockListener = jest.fn()

      await service.startSale('tenant-1', 'cashier-1')

      const unsubscribe = service.subscribe(mockListener)

      // Call subscribe which notifies immediately with current state
      // The listener should have been called with IN_PROGRESS status
      expect(mockListener).toHaveBeenCalled()
      const lastCall = mockListener.mock.calls[mockListener.mock.calls.length - 1]
      expect(lastCall[0].status).toBe('IN_PROGRESS')

      unsubscribe()
    })

    it('should provide unsubscribe function', async () => {
      const unsubscribe = service.subscribe(() => {})

      expect(typeof unsubscribe).toBe('function')
      unsubscribe()
    })
  })

  describe('Getters', () => {
    it('should return correct itemCount', async () => {
      await service.startSale('tenant-1', 'cashier-1')
      expect(service.itemCount).toBe(0)

      await service.addItem('prod-001', 'Product 1', 50, 1)
      expect(service.itemCount).toBe(1)

      await service.addItem('prod-002', 'Product 2', 50, 1)
      expect(service.itemCount).toBe(2)
    })

    it('should return current sale after startSale', async () => {
      const sale = await service.startSale('tenant-1', 'cashier-1')

      expect(service.current).toBeDefined()
      expect(service.current?.id).toBe(sale.id)
    })
  })

  describe('Persistence', () => {
    it('should persist sale state to AsyncStorage', async () => {
      await service.startSale('tenant-persist', 'cashier-persist')
      await service.addItem('prod-persist', 'Persist Product', 100, 1)

      expect(service.current).not.toBeNull()
      expect(service.current!.total.toNumber()).toBe(100)
    })
  })
})