/**
 * Query: GetSaleSummary - Sales Context
 * Returns read model for sale summary
 */

import { z } from 'zod'
import { SaleRepository } from '../../ports/SaleRepository'

export const GetSaleSummaryQuerySchema = z.object({
  saleId: z.string().uuid(),
  tenantId: z.string().uuid(),
})

export interface GetSaleSummaryQuery {
  saleId: string
  tenantId: string
}

export interface SaleSummary {
  id: string
  status: string
  total: number
  itemCount: number
  items: Array<{
    productId: string
    productName: string
    quantity: number
    unitPrice: number
    totalPrice: number
  }>
  createdAt: Date
}

export class GetSaleSummaryHandler {
  constructor(private saleRepo: SaleRepository) {}

  async handle(query: GetSaleSummaryQuery): Promise<SaleSummary | null> {
    const sale = await this.saleRepo.findById(query.saleId, query.tenantId)
    if (!sale) {
      return null
    }

    return {
      id: sale.id,
      status: sale.status,
      total: sale.total.toNumber(),
      itemCount: sale.itemCount,
      items: sale.itemsList.map(item => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toNumber(),
        totalPrice: item.total.toNumber(),
      })),
      createdAt: sale.createdAt,
    }
  }
}