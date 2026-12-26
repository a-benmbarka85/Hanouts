/**
 * Cart Entity - Value Object for Sale Items
 * Manages collection of items with stock validation
 */

import { Decimal } from 'decimal.js'
import { SaleItem } from './SaleItem'

export class Cart {
  private items: Map<string, SaleItem> = new Map()

  get itemsList(): SaleItem[] {
    return Array.from(this.items.values())
  }

  get itemCount(): number {
    return Array.from(this.items.values()).reduce((sum, item) => sum + item.quantity, 0)
  }

  get total(): Decimal {
    const sum = Array.from(this.items.values()).reduce(
      (acc, item) => acc.plus(item.total),
      new Decimal(0)
    )
    return sum
  }

  hasItem(productId: string): boolean {
    return this.items.has(productId)
  }

  addItem(
    productId: string,
    productName: string,
    quantity: number,
    unitPrice: Decimal | string | number
  ): void {
    if (quantity <= 0) {
      throw new Error('QUANTITY_MUST_BE_POSITIVE')
    }

    const price = unitPrice instanceof Decimal ? unitPrice : new Decimal(unitPrice)
    if (!price.gt(0)) {
      throw new Error('PRICE_MUST_BE_POSITIVE')
    }

    if (this.items.has(productId)) {
      const existingItem = this.items.get(productId)!
      existingItem.addQuantity(quantity)
    } else {
      const item = new SaleItem({
        productId,
        productName,
        quantity,
        unitPrice: price,
      })
      this.items.set(productId, item)
    }
  }

  removeItem(productId: string, quantity?: number): void {
    if (!this.items.has(productId)) {
      throw new Error('ITEM_NOT_FOUND')
    }

    if (quantity === undefined) {
      this.items.delete(productId)
    } else {
      const item = this.items.get(productId)!
      if (quantity <= 0) {
        throw new Error('QUANTITY_MUST_BE_POSITIVE')
      }
      if (quantity >= item.quantity) {
        this.items.delete(productId)
      } else {
        item.setQuantity(item.quantity - quantity)
      }
    }
  }

  updateQuantity(productId: string, quantity: number): void {
    if (!this.items.has(productId)) {
      throw new Error('ITEM_NOT_FOUND')
    }

    if (quantity <= 0) {
      this.items.delete(productId)
    } else {
      const item = this.items.get(productId)!
      item.setQuantity(quantity)
    }
  }

  clear(): void {
    this.items.clear()
  }

  isEmpty(): boolean {
    return this.items.size === 0
  }

  getCountByProduct(productId: string): number {
    const item = this.items.get(productId)
    return item ? item.quantity : 0
  }
}