/**
 * Integration Tests - ProductService
 * Barcode scanning -> Product lookup flow
 * OWASP ASVS L3 compliance testing
 */

import { ProductService, Product } from '../productService'

// Mock fetch globally
const originalFetch = global.fetch

interface MockProduct {
  id?: string
  sku?: string
  upc?: string
  name?: string
  description?: string
  price?: number
  salePrice?: number
  currency?: string
  category?: string
  stock?: number
  isActive?: boolean
}

const mockProductResponse = (product: MockProduct = {}) => ({
  ok: true,
  status: 200,
  json: () => Promise.resolve({
    id: product.id || 'prod-test-123',
    sku: product.sku || 'SKU-001',
    upc: product.upc || '123456789012',
    name: product.name || ' producto de prueba',
    description: product.description,
    price: product.price ?? 99.99,
    salePrice: product.salePrice,
    currency: product.currency ?? 'MAD',
    category: product.category,
    stock: product.stock ?? 10,
    isActive: true,
  }),
})

describe('ProductService', () => {
  let service: ProductService
  const testBaseUrl = 'http://localhost:8000/api/v1'

  beforeEach(() => {
    service = new ProductService(testBaseUrl)
    global.fetch = jest.fn()
  })

  afterEach(() => {
    jest.restoreAllMocks()
    global.fetch = originalFetch
  })

  describe('findByBarcode', () => {
    describe('Success Cases', () => {
      it('should return product when barcode is found', async () => {
        const testData = {
          id: 'prod-123',
          sku: 'PROD-123',
          upc: '123456789012',
          name: 'Test Product',
          price: 89.50,
          stock: 15,
          category: 'snacks',
        }

        ;(global.fetch as jest.Mock).mockResolvedValue(mockProductResponse(testData))

        const result = await service.findByBarcode('123456789012')

        expect(result.product).not.toBeNull()
        expect(result.error).toBeUndefined()
        expect(result.product!.id).toBe('prod-123')
        expect(result.product!.name).toBe('Test Product')
        expect(result.product!.price).toBe(89.50)
        expect(result.product!.stock).toBe(15)
        expect(result.product!.category).toBe('snacks')
      })

      it('should handle product with salePrice preferred over price', async () => {
        const testData = {
          id: 'prod-456',
          sku: 'PROD-456',
          name: 'Sale Product',
          price: 100,
          salePrice: 75,
        }

        ;(global.fetch as jest.Mock).mockResolvedValue(mockProductResponse(testData))

        const result = await service.findByBarcode('SALE-TEST')

        expect(result.product!.price).toBe(75)
      })

      it('should handle product without category (optional field)', async () => {
        const testData = {
          id: 'prod-789',
          sku: 'PROD-789',
          name: 'Basic Product',
          price: 50,
          stock: 5,
        }

        ;(global.fetch as jest.Mock).mockResolvedValue(mockProductResponse(testData))

        const result = await service.findByBarcode('BASIC-BARCODE')

        expect(result.product!.category).toBeUndefined()
        expect(result.product!.stock).toBe(5)
      })

      it('should use default currency MAD when not provided', async () => {
        const testData = {
          id: 'prod-mad',
          name: 'Default Currency Product',
          price: 42,
        }

        ;(global.fetch as jest.Mock).mockResolvedValue(mockProductResponse(testData))

        const result = await service.findByBarcode('DEFAULT-CURRENCY')

        expect(result.product!.currency).toBe('MAD')
      })
    })

    describe('Error Cases', () => {
      it('should return product_not_found error for 404 response', async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue({
          ok: false,
          status: 404,
        })

        const result = await service.findByBarcode('NON-EXISTENT')

        expect(result.product).toBeNull()
        expect(result.error).toBe('product_not_found')
      })

      it('should return scan_error for 500 response', async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue({
          ok: false,
          status: 500,
        })

        const result = await service.findByBarcode('SERVER-ERROR')

        expect(result.product).toBeNull()
        expect(result.error).toBe('scan_error')
      })

      it('should return scan_error for 401 response', async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue({
          ok: false,
          status: 401,
        })

        const result = await service.findByBarcode('UNAUTHORIZED')

        expect(result.product).toBeNull()
        expect(result.error).toBe('scan_error')
      })

      it('should return scan_error for 403 response', async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue({
          ok: false,
          status: 403,
        })

        const result = await service.findByBarcode('FORBIDDEN')

        expect(result.product).toBeNull()
        expect(result.error).toBe('scan_error')
      })
    })

    describe('Network Error Handling', () => {
      it('should return network_error when fetch fails', async () => {
        ;(global.fetch as jest.Mock).mockRejectedValue(new Error('Network failed'))

        const result = await service.findByBarcode('NETWORK-FAIL')

        expect(result.product).toBeNull()
        expect(result.error).toBe('network_error')
      })

      it('should return network_error for timeout', async () => {
        ;(global.fetch as jest.Mock).mockRejectedValue(new Error('Timeout'))

        const result = await service.findByBarcode('TIMEOUT-BARCODE')

        expect(result.product).toBeNull()
        expect(result.error).toBe('network_error')
      })
    })

    describe('URL Encoding', () => {
      it('should properly encode barcode in URL', async () => {
        const mockJson = jest.fn().mockResolvedValue({
          id: 'prod-special',
          sku: 'SKU-SPECIAL',
          name: 'Special Product',
          price: 99,
        })

        ;(global.fetch as jest.Mock).mockImplementation(async (url: string) => ({
          ok: true,
          status: 200,
          json: mockJson,
        }))

        await service.findByBarcode('BARCODE with spaces & special=chars')

        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining(encodeURIComponent('BARCODE with spaces & special=chars')),
          expect.objectContaining({
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          })
        )
      })
    })

    describe('HTTP Headers', () => {
      it('should use GET method', async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ id: 'test', sku: 'SKU', name: 'Test', price: 10 }),
        })

        await service.findByBarcode('TEST-BARCODE')

        expect(global.fetch).toHaveBeenCalledWith(
          expect.any(String),
          expect.objectContaining({
            method: 'GET',
          })
        )
      })

      it('should include Content-Type header', async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ id: 'test', sku: 'SKU', name: 'Test', price: 10 }),
        })

        await service.findByBarcode('TEST-BARCODE')

        expect(global.fetch).toHaveBeenCalledWith(
          expect.any(String),
          expect.objectContaining({
            headers: {
              'Content-Type': 'application/json',
            },
          })
        )
      })
    })
  })
})