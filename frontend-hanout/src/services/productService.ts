/**
 * Product Service - React Native Client
 * Hanout POS Frontend
 * Busca productos por código de barras/SKU
 * ASVS L3 compliance: tenant isolation via x-tenant-id header
 */

import { z } from 'zod'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

const TENANT_KEY = '@hanout/tenant_id'
const API_BASE_URL = process.env.EXPO_API_URL || 'http://localhost:8000/api/v1'

const ProductSchema = z.object({
  id: z.string(),
  sku: z.string(),
  upc: z.string().optional(),
  name: z.string(),
  description: z.string().optional(),
  price: z.number(),
  currency: z.string().optional(),
  category: z.string().optional(),
  stock: z.number().optional(),
  active: z.boolean().optional(),
})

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

export class ProductService {
  private baseUrl: string
  private tenantId: string | null = null
  private currentTenantId: string | null = null

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl
  }

  async getTenantId(): Promise<string | null> {
    if (this.tenantId && this.currentTenantId === this.tenantId) {
      return this.tenantId
    }
    if (Platform.OS === 'web') {
      this.tenantId = localStorage.getItem(TENANT_KEY)
    } else {
      this.tenantId = await SecureStore.getItemAsync(TENANT_KEY)
    }
    this.currentTenantId = this.tenantId
    return this.tenantId
  }

  async setTenantId(tenantId: string): Promise<void> {
    this.tenantId = tenantId
    this.currentTenantId = tenantId
    if (Platform.OS === 'web') {
      localStorage.setItem(TENANT_KEY, tenantId)
    } else {
      await SecureStore.setItemAsync(TENANT_KEY, tenantId)
    }
  }

  async clearTenantId(): Promise<void> {
    this.tenantId = null
    this.currentTenantId = null
    if (Platform.OS === 'web') {
      localStorage.removeItem(TENANT_KEY)
    } else {
      await SecureStore.deleteItemAsync(TENANT_KEY)
    }
  }

  private async getHeaders(): Promise<Record<string, string>> {
    const tenantId = await this.getTenantId()

    return {
      'Content-Type': 'application/json',
      ...(tenantId ? { 'x-tenant-id': tenantId } : {}),
    }
  }

  private async searchByEndpoint(
    endpoint: string,
    param: string
  ): Promise<ProductSearchResult> {
    try {
      const headers = await this.getHeaders()

      if (!headers['x-tenant-id']) {
        return {
          product: null,
          error: 'tenant_not_configured',
        }
      }

      const response = await fetch(
        `${this.baseUrl}/${endpoint}/${encodeURIComponent(param)}`,
        {
          method: 'GET',
          headers,
        }
      )

      if (!response.ok) {
        if (response.status === 404) {
          return {
            product: null,
            error: 'product_not_found',
          }
        }
        if (response.status === 400) {
          return {
            product: null,
            error: 'validation_error',
          }
        }
        return {
          product: null,
          error: 'scan_error',
        }
      }

      const data = await response.json()
      const parsed = ProductSchema.parse(data)

      return {
        product: {
          id: parsed.id,
          sku: parsed.sku,
          upc: parsed.upc,
          name: parsed.name,
          description: parsed.description,
          price: parsed.price,
          currency: parsed.currency || 'MAD',
          category: parsed.category,
          stock: parsed.stock ?? 0,
          active: parsed.active ?? true,
        },
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error('Product validation error:', error)
      }
      console.error('Product search error:', error)
      return {
        product: null,
        error: 'network_error',
      }
    }
  }

  async findByBarcode(barcode: string): Promise<ProductSearchResult> {
    return this.searchByEndpoint('products/barcode', barcode)
  }

  async findBySku(sku: string): Promise<ProductSearchResult> {
    return this.searchByEndpoint('products/sku', sku)
  }
}

export const productService = new ProductService()