/**
 * Use Case: StartSale - Sales Context
 * Creates a new sale in CREATED status
 */

import { z } from 'zod'
import { Sale } from '../../domain/sale/Sale'
import { SaleRepository } from '../../ports/SaleRepository'

export const StartSaleCommandSchema = z.object({
  tenantId: z.string().uuid(),
  cashierId: z.string().uuid(),
  customerName: z.string().optional(),
})

export interface StartSaleCommand {
  tenantId: string
  cashierId: string
  customerName?: string
}

export interface StartSaleResult {
  saleId: string
  status: string
}

export class StartSaleHandler {
  constructor(private saleRepo: SaleRepository) {}

  async handle(command: StartSaleCommand): Promise<StartSaleResult> {
    const sale = new Sale({
      tenantId: command.tenantId,
      cashierId: command.cashierId,
      customerName: command.customerName,
    })

    await this.saleRepo.save(sale)

    return {
      saleId: sale.id,
      status: sale.status,
    }
  }
}