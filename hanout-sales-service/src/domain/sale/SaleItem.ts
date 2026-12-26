/**
 * Sale Item Value Object
 * Represents a single item in a sale
 */

import { Decimal } from 'decimal.js'

export class SaleItem {
  public readonly productId: string
  public readonly productName: string
  public quantity: number
  public unitPrice: Decimal
  public readonly addedAt: Date

  constructor(params: {
    productId: string
    productName: string
    quantity: number
    unitPrice: Decimal | string | number
  }) {
    if (params.quantity <= 0) {
      throw new Error('QUANTITY_MUST_BE_POSITIVE')
    }

    this.productId = params.productId
    this.productName = params.productName
    this.quantity = params.quantity
    this.unitPrice = params.unitPrice instanceof Decimal
      ? params.unitPrice
      : new Decimal(params.unitPrice)
    this.addedAt = new Date()
  }

  get total(): Decimal {
    return this.unitPrice.times(this.quantity)
  }

  addQuantity(amount: number): void {
    if (amount <= 0) {
      throw new Error('QUANTITY_MUST_BE_POSITIVE')
    }
    this.quantity += amount
  }

  setQuantity(amount: number): void {
    if (amount <= 0) {
      throw new Error('QUANTITY_MUST_BE_POSITIVE')
    }
    this.quantity = amount
  }

  toJSON() {
    return {
      productId: this.productId,
      productName: this.productName,
      quantity: this.quantity,
      unitPrice: this.unitPrice.toString(),
      total: this.total.toString(),
      addedAt: this.addedAt,
    }
  }
}