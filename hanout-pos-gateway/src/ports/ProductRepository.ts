/**
 * Port Interface - Product Repository
 * Hexagonal Architecture: Domain-Driven Design
 */

import { Product } from '../domain/Product'

export interface ProductRepository {
  /**
   * Find product by barcode with SKU fallback
   * ASVS L3: tenant isolation enforced
   */
  findByBarcode(barcode: string, tenantId: string): Promise<Product | null>

  /**
   * Find product by ID
   */
  findById(id: string, tenantId: string): Promise<Product | null>

  /**
   * Find product by SKU
   */
  findBySku(sku: string, tenantId: string): Promise<Product | null>

  /**
   * Save product
   */
  save(product: Product): Promise<void>
}