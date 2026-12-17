/**
 * Product Service - React Native Client
 * Hanout POS Frontend
 * Busca productos por código de barras/SKU
 */

import { Decimal } from 'decimal.js'

export interface Product {
  id: string
  sku: string
  upc?: string
  name: string
  description?: string
  price: number
  currency: string
  category?: string
  stock: number
  active: boolean
}

export interface ProductSearchResult {
  product: Product | null
  error?: string
}

const API_BASE_URL = process.env.EXPO_API_URL || 'http://localhost:8000/api/v1'

export class ProductService {
  private baseUrl: string

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl
  }

  async findByBarcode(barcode: string): Promise<ProductSearchResult> {
    try {
      const response = await fetch(`${this.baseUrl}/products/barcode/${encodeURIComponent(barcode)}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        if (response.status === 404) {
          return {
            product: null,
            error: 'product_not_found',
          }
        }
        return {
          product: null,
          error: 'scan_error',
        }
      }

      const data = await response.json()
      return {
        product: {
          id: data.id,
          sku: data.sku,
          upc: data.upc,
          name: data.name,
          description: data.description,
          price: data.salePrice || data.price,
          currency: data.currency || 'MAD',
          category: data.category,
          stock: data.stock ?? 0,
          active: data.isActive ?? true,
        },
      }
    } catch (error) {
      console.error('Product search error:', error)
      return {
        product: null,
        error: 'network_error',
      }
    }
  }
}

export const productService = new ProductService()