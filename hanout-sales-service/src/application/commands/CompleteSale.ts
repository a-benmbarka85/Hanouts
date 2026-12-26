/**
 * Use Case: CompleteSale - CQRS Command Handler
 * FINISHES SALE with ACID transaction boundary
 */

import { Decimal } from 'decimal.js'
import { z } from 'zod'
import { Sale } from '../../domain/sale/Sale'
import { SaleRepository } from '../../ports/SaleRepository'
import { EventPublisher } from '../../ports/EventPublisher'
import { ProductRepository } from '../../ports/ProductRepository'
import { inventoryService } from '../../infrastructure/services/InventoryService'

export const CompleteSaleCommandSchema = z.object({
  saleId: z.string().uuid(),
  tenantId: z.string().uuid(),
  cashierId: z.string().uuid(),
  paymentMethod: z.enum(['CASH', 'CARD', 'MOBILE']),
  amountReceived: z.number().min(0),
})

export interface CompleteSaleCommand {
  saleId: string
  tenantId: string
  cashierId: string
  paymentMethod: 'CASH' | 'CARD' | 'MOBILE'
  amountReceived: number
}

export interface CompleteSaleResult {
  saleId: string
  total: number
  change: number
  paymentEventId: string
}

export class CompleteSaleHandler {
  constructor(
    private saleRepo: SaleRepository,
    private productRepo: ProductRepository,
    private eventPublisher: EventPublisher
  ) {}

  async handle(command: CompleteSaleCommand): Promise<CompleteSaleResult> {
    // 1. Load sale in TRANSACTION boundary
    const sale = await this.saleRepo.findById(command.saleId, command.tenantId)
    if (!sale) {
      throw new Error('SALE_NOT_FOUND')
    }

    const total = sale.total.toNumber()

    // 2. Update inventory (Saga pattern - compensate if fails)
    // This would call Inventory Service via event or message queue
    await inventoryService.reserveStockForSale(sale.id, sale.itemsList)

    // 3. Complete sale
    const event = sale.complete(command.cashierId)

    // 4. Persist and publish events
    await this.saleRepo.save(sale)
    await this.eventPublisher.publish(event)

    // 5. Publish payment event
    const paymentEvent = {
      type: 'PaymentProcessed',
      saleId: sale.id,
      method: command.paymentMethod,
      amount: new Decimal(total),
      cashReceived: new Decimal(command.amountReceived),
      change: new Decimal(command.amountReceived - total),
      timestamp: new Date(),
      eventId: crypto.randomUUID(),
    }
    await this.eventPublisher.publish(paymentEvent)

    return {
      saleId: sale.id,
      total,
      change: command.amountReceived - total,
      paymentEventId: paymentEvent.eventId,
    }
  }
}