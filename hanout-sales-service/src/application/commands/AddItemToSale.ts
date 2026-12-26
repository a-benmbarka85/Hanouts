/**
 * Use Case: AddItemToSale - CQRS Command Handler
 * Adds item to active sale with stock validation
 */

import { Decimal } from 'decimal.js'
import { z } from 'zod'
import { Sale } from '../../domain/sale/Sale'
import { SaleRepository } from '../../ports/SaleRepository'
import { ProductRepository } from '../../ports/ProductRepository'
import { EventPublisher } from '../../ports/EventPublisher'

export const AddItemToSaleCommandSchema = z.object({
  saleId: z.string().uuid(),
  productId: z.string().uuid(),
  quantity: z.number().positive(),
  unitPrice: z.union([z.string(), z.number()]).transform((v) => new Decimal(v)),
  tenantId: z.string().uuid(),
})

export interface AddItemToSaleCommand {
  saleId: string
  productId: string
  quantity: number
  unitPrice: Decimal
  tenantId: string
}

export interface AddItemToSaleResult {
  saleId: string
  total: number
  itemCount: number
}

export class AddItemToSaleHandler {
  constructor(
    private saleRepo: SaleRepository,
    private productRepo: ProductRepository,
    private eventPublisher: EventPublisher
  ) {}

  async handle(command: AddItemToSaleCommand): Promise<AddItemToSaleResult> {
    // 1. Load sale in TRANSCTION boundary
    const sale = await this.saleRepo.findById(command.saleId, command.tenantId)
    if (!sale) {
      throw new Error('SALE_NOT_FOUND')
    }

    // 2. Load product for stock validation
    const product = await this.productRepo.findById(command.productId, command.tenantId)
    if (!product) {
      throw new Error('PRODUCT_NOT_FOUND')
    }

    // 3. Validate stock availability
    if (!product.canSell(command.quantity)) {
      throw new Error('INSUFFICIENT_STOCK')
    }

    // 4. Add item to sale
    const event = sale.addItem(
      command.productId,
      product.name,
      command.quantity,
      command.unitPrice
    )

    // 5. Reduce stock (Saga: this will be compensated on sale completion/cancellation)
    await this.productRepo.reduceStock(command.productId, command.quantity, command.tenantId)

    // 6. Persist and publish event
    await this.saleRepo.save(sale)
    await this.eventPublisher.publish(event)

    return {
      saleId: sale.id,
      total: sale.total.toNumber(),
      itemCount: sale.itemCount,
    }
  }
}