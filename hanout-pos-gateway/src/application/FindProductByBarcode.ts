/**
 * Use Case: Find Product By Barcode
 * CQRS Query Handler
 * ASVS L3 compliance: tenant isolation, audit logging
 */

import { Product, ProductDTO } from '../domain/Product'
import { ProductRepository } from '../ports/ProductRepository'
import { z } from 'zod'

export const FindProductByBarcodeSchema = z.object({
  barcode: z.string().min(1).max(50),
  tenantId: z.string().uuid(),
})

export interface FindProductByBarcodeQuery {
  barcode: string
  tenantId: string
}

export interface AuditEvent {
  type: 'ProductLookup'
  eventId: string
  aggregateId: string
  userId?: string
  ip?: string
  userAgent?: string
  query: string
  found: boolean
  fallbackUsed: boolean
  timestamp: Date
}

export class FindProductByBarcodeHandler {
  private auditEnabled: boolean

  constructor(
    private productRepo: ProductRepository,
    auditEnabled: boolean = true
  ) {
    this.auditEnabled = auditEnabled
  }

  async handle(query: FindProductByBarcodeQuery): Promise<ProductDTO | null> {
    const { barcode, tenantId } = query

    const product = await this.productRepo.findByBarcode(barcode, tenantId)

    if (!product) {
      await this.emitAuditLog({
        type: 'ProductLookup',
        eventId: crypto.randomUUID(),
        aggregateId: '',
        query: barcode,
        found: false,
        fallbackUsed: false,
        timestamp: new Date(),
        tenantId,
      })

      return null
    }

    await this.emitAuditLog({
      type: 'ProductLookup',
      eventId: crypto.randomUUID(),
      aggregateId: product.id,
      query: barcode,
      found: true,
      fallbackUsed: product.upc !== barcode,
      timestamp: new Date(),
      tenantId,
    })

    return this.toProductDTO(product)
  }

  private toProductDTO(product: Product): ProductDTO {
    return {
      id: product.id,
      sku: product.sku,
      upc: product.upc,
      name: product.name,
      description: product.description,
      salePrice: product.salePrice.toString(),
      currency: 'MAD',
      category: product.category,
      stock: product.stock,
      isActive: product.isActive,
    }
  }

  private async emitAuditLog(event: AuditEvent & { tenantId: string }): Promise<void> {
    if (!this.auditEnabled) return

    console.log(JSON.stringify({
      timestamp: event.timestamp.toISOString(),
      eventId: event.eventId,
      type: event.type,
      aggregateId: event.aggregateId,
      tenantId: event.tenantId,
      queryType: 'barcode',
      found: event.found,
      fallbackUsed: event.fallbackUsed,
    }))
  }
}