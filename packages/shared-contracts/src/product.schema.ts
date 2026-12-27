import { z } from "zod"
import { Decimal } from "decimal.js"

// ==================== Product Schemas ====================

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

/** Alias for backward compatibility */
export const BarcodeParamsSchema = ProductBarcodeSchema

export const ProductQuerySchema = z.object({
  barcode: z.string().min(1).max(50),
  tenantId: z.string().uuid(),
})

// ==================== Product DTO Schemas ====================

export const ProductSearchResponseSchema = z.object({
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

// ==================== Common Schema ====================

export const TenantIdSchema = z.string().uuid()

// ==================== Types ====================

export type ProductProps = z.infer<typeof ProductSchema>
export type ProductData = ProductProps
export type ProductDataInput = ProductProps
export type ProductDTO = z.infer<typeof ProductSearchResponseSchema>
export type BarcodeParams = z.infer<typeof ProductBarcodeSchema>
export type TenantId = z.infer<typeof TenantIdSchema>

export interface ProductSearchResult {
  product: ProductDTO | null
  error?: string
}