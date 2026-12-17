/**
 * Product Aggregate Root - DDD Pattern for POS Gateway
 * ASVS L3 compliance: tenant isolation, audit trail
 */

import { Decimal } from 'decimal.js'
import { z } from 'zod'

// Use Node.js global crypto.randomUUID (ES2022)

// Zod schemas for validation (OWASP ASVS L2: input validation)
export const ProductSchema = z.object({
  id: z.string().uuid().optional(),
  tenantId: z.string().uuid(),
  sku: z.string().max(50),
  upc: z.string().max(50).optional().nullable(),
  name: z.string().max(255),
  description: z.string().max(1000).optional().nullable(),
  category: z.string().max(100).optional().nullable(),
  purchasePrice: z.preprocess(
    (val) => (typeof val === 'string' || typeof val === 'number' || val instanceof Decimal ? new Decimal(val) : val),
    z.instanceof(Decimal)
  ).default(() => new Decimal(0)),
  salePrice: z.preprocess(
    (val) => (typeof val === 'string' || typeof val === 'number' || val instanceof Decimal ? new Decimal(val) : val),
    z.instanceof(Decimal)
  ).default(() => new Decimal(0)),
  isActive: z.boolean().default(true),
  stock: z.number().int().min(0).default(0),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
})

export const ProductBarcodeSchema = z.object({
  barcode: z.string().min(1).max(50),
})

export const ProductQuerySchema = z.object({
  barcode: z.string().min(1).max(50),
  tenantId: z.string().uuid(),
})

export type ProductProps = z.infer<typeof ProductSchema>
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