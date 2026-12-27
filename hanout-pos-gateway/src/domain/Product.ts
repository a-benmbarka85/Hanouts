/**
 * Product Aggregate Root - DDD Pattern for POS Gateway
 * ASVS L3 compliance: tenant isolation, audit trail
 */

import { Decimal } from 'decimal.js'
import { ProductProps } from '@hanout/shared-contracts'

export type ProductData = ProductProps

export interface ProductDTO {
  id: string
  sku: string
  upc?: string | null
  name: string
  description: string | null
  salePrice: string
  currency: string
  category?: string | null
  stock: number
  isActive: boolean
}

export interface ProductSearchResult {
  product: ProductDTO | null
  error?: string
}

export class Product {
  constructor(
    public id: string,
    public tenantId: string,
    public sku: string,
    public upc: string | null,
    public name: string,
    public description: string | null,
    public category: string | null,
    public purchasePrice: Decimal,
    public salePrice: Decimal,
    public isActive: boolean,
    public stock: number,
    public createdAt: Date,
    public updatedAt: Date,
    public barcode?: string,
  ) {}

  static create(data: ProductData): Product {
    const id = crypto.randomUUID()
    return new Product(
      id,
      data.tenantId,
      data.sku,
      data.upc ?? null,
      data.name,
      data.description ?? null,
      data.category ?? null,
      new Decimal(data.purchasePrice),
      new Decimal(data.salePrice),
      data.isActive ?? true,
      data.stock ?? 0,
      data.createdAt ?? new Date(),
      data.updatedAt ?? new Date(),
    )
  }

  toJSON() {
    return {
      id: this.id,
      tenantId: this.tenantId,
      sku: this.sku,
      upc: this.upc,
      name: this.name,
      description: this.description,
      category: this.category,
      purchasePrice: this.purchasePrice.toString(),
      salePrice: this.salePrice.toString(),
      isActive: this.isActive,
      stock: this.stock,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    }
  }
}