/**
 * Product Aggregate - Sales Context
 * Manages inventory and pricing for POS
 */

import { Decimal } from 'decimal.js'
import { randomUUID } from 'crypto'

export class Product {
  public readonly id: string
  public readonly name: string
  public readonly sku: string
  public purchasePrice: Decimal
  public salePrice: Decimal
  public stock: number
  public readonly tenantId: string

  constructor(params: {
    id?: string
    name: string
    sku: string
    purchasePrice: Decimal | string | number
    salePrice: Decimal | string | number
    stock: number
    tenantId: string
  }) {
    if (!params.sku || params.sku.trim().length === 0) {
      throw new Error('INVALID_SKU')
    }
    if (!params.name || params.name.trim().length === 0) {
      throw new Error('INVALID_NAME')
    }

    const salePriceDecimal = params.salePrice instanceof Decimal
      ? params.salePrice
      : new Decimal(params.salePrice)

    if (salePriceDecimal.isNegative()) {
      throw new Error('SALE_PRICE_CANNOT_BE_NEGATIVE')
    }

    this.id = params.id || randomUUID()
    this.sku = params.sku.toUpperCase()
    this.name = params.name
    this.purchasePrice = params.purchasePrice instanceof Decimal
      ? params.purchasePrice
      : new Decimal(params.purchasePrice)
    this.salePrice = salePriceDecimal
    this.stock = params.stock
    this.tenantId = params.tenantId

    if (this.stock < 0) {
      throw new Error('STOCK_CANNOT_BE_NEGATIVE')
    }
  }

  canSell(quantity: number): boolean {
    return this.stock >= quantity
  }

  reduceStock(quantity: number): void {
    if (quantity <= 0) {
      throw new Error('QUANTITY_MUST_BE_POSITIVE')
    }
    if (!this.canSell(quantity)) {
      throw new Error('INSUFFICIENT_STOCK')
    }
    this.stock -= quantity
  }

  increaseStock(quantity: number): void {
    if (quantity <= 0) {
      throw new Error('QUANTITY_MUST_BE_POSITIVE')
    }
    this.stock += quantity
  }

  setStock(quantity: number): void {
    if (quantity < 0) {
      throw new Error('STOCK_CANNOT_BE_NEGATIVE')
    }
    this.stock = quantity
  }

  setSalePrice(price: Decimal | string | number): void {
    const newPrice = price instanceof Decimal ? price : new Decimal(price)
    if (!newPrice.gt(0)) {
      throw new Error('PRICE_MUST_BE_POSITIVE')
    }
    this.salePrice = newPrice
  }
}