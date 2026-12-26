/**
 * Port Interface - Product Repository
 * Hexagonal Architecture: Sales Context (read-only for sales)
 */

import { Product } from '../domain/sale/Product'

export interface ProductRepository {
  findById(id: string, tenantId?: string): Promise<Product | null>

  findBySku(sku: string, tenantId?: string): Promise<Product | null>

  findAll(tenantId: string, options?: { limit?: number; offset?: number }): Promise<Product[]>

  save(product: Product): Promise<void>

  reduceStock(productId: string, quantity: number, tenantId?: string): Promise<void>

  increaseStock(productId: string, quantity: number, tenantId?: string): Promise<void>

  checkStock(productId: string, quantity: number, tenantId?: string): Promise<boolean>
}