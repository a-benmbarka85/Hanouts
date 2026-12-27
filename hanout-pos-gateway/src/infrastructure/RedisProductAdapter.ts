/**
 * Redis Product Adapter - Infrastructure Layer
 * Simple in-memory fallback for product data (no Redis required for basic ops)
 */

import { ProductRepository } from '../ports/ProductRepository'
import { Product } from '../domain/Product'

export class RedisProductAdapter implements ProductRepository {
  // Simple in-memory store for demo - replace with Redis implementation
  private products: Map<string, Product> = new Map()

  async findByBarcode(barcode: string, tenantId: string): Promise<Product | null> {
    // In production, this would query Redis with tenant isolation
    const key = `${tenantId}:${barcode}`
    return this.products.get(key) || null
  }

  async findById(id: string, tenantId: string): Promise<Product | null> {
    const key = `${tenantId}:${id}`
    return this.products.get(key) || null
  }

  async findBySku(sku: string, tenantId: string): Promise<Product | null> {
    // Search by tenant prefix
    for (const [key, product] of this.products) {
      if (key.startsWith(`${tenantId}:`) && product.sku === sku) {
        return product
      }
    }
    return null
  }

  async save(product: Product): Promise<void> {
    const key = `${product.tenantId}:${product.barcode}`
    this.products.set(key, product)
  }
}