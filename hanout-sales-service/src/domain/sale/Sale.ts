/**
 * Sale Aggregate Root - Sales Context
 * Implements: addItem, removeItem, calculateTotal, complete
 * Saga Pattern: Coordinates with InventoryService via events
 * ACID Transaction boundaries managed at use case level
 */

import { Decimal } from 'decimal.js'
import { randomUUID } from 'crypto'
import { SaleItem } from './SaleItem'
import { SaleStatus } from './SaleStatus'

export class Sale {
  public readonly id: string
  public readonly tenantId: string
  public readonly cashierId: string
  public readonly createdAt: Date
  private items: SaleItem[] = []
  private _status: SaleStatus = SaleStatus.CREATED

  constructor(params: {
    id?: string
    tenantId: string
    cashierId: string
    customerName?: string
  }) {
    this.id = params.id || randomUUID()
    this.tenantId = params.tenantId
    this.cashierId = params.cashierId
    this.createdAt = new Date()
  }

  get status(): SaleStatus {
    return this._status
  }

  get total(): Decimal {
    const sum = this.items.reduce((acc, item) => acc.plus(item.total), new Decimal('0'))
    return sum
  }

  get itemCount(): number {
    return this.items.reduce((sum, item) => sum + item.quantity, 0)
  }

  get itemsList(): SaleItem[] {
    return [...this.items]
  }

  hasItems(): boolean {
    return this.items.length > 0
  }

  addItem(
    productId: string,
    productName: string,
    quantity: number,
    unitPrice: Decimal | string | number
  ): SaleItemAdded {
    if (this._status !== SaleStatus.CREATED && this._status !== SaleStatus.IN_PROGRESS) {
      throw new Error('SALE_NOT_ACTIVE')
    }

    const priceDecimal = unitPrice instanceof Decimal ? unitPrice : new Decimal(unitPrice)
    if (!priceDecimal.gt(0)) {
      throw new Error('PRICE_MUST_BE_POSITIVE')
    }
    if (quantity <= 0) {
      throw new Error('QUANTITY_MUST_BE_POSITIVE')
    }

    const existingItem = this.items.find(i => i.productId === productId)

    let item: SaleItem
    if (existingItem) {
      existingItem.addQuantity(quantity)
      item = existingItem
    } else {
      item = new SaleItem({
        productId,
        productName,
        quantity,
        unitPrice: priceDecimal,
      })
      this.items.push(item)
    }

    this._status = SaleStatus.IN_PROGRESS

    return {
      type: 'SaleItemAdded',
      saleId: this.id,
      item,
      timestamp: new Date(),
      eventId: randomUUID(),
    }
  }

  removeItem(productId: string): ItemRemoved {
    const index = this.items.findIndex(i => i.productId === productId)
    if (index === -1) {
      throw new Error('ITEM_NOT_FOUND')
    }

    const removed = this.items.splice(index, 1)[0]

    if (this.items.length === 0) {
      this._status = SaleStatus.CREATED
    }

    return {
      type: 'ItemRemoved',
      saleId: this.id,
      productId,
      quantity: removed.quantity,
      timestamp: new Date(),
      eventId: randomUUID(),
    }
  }

  complete(cashierId: string): SaleCompleted {
    if (this._status !== SaleStatus.IN_PROGRESS) {
      throw new Error('SALE_NOT_IN_PROGRESS')
    }

    if (this.items.length === 0) {
      throw new Error('EMPTY_SALE')
    }

    this._status = SaleStatus.COMPLETED

    return {
      type: 'SaleCompleted',
      saleId: this.id,
      total: this.total,
      itemCount: this.itemCount,
      cashierId,
      timestamp: new Date(),
      eventId: randomUUID(),
    }
  }

  cancel(reason: string): SaleCancelled {
    if (this._status === SaleStatus.COMPLETED || this._status === SaleStatus.CANCELLED) {
      throw new Error('SALE_CANNOT_BE_CANCELLED')
    }

    this._status = SaleStatus.CANCELLED

    return {
      type: 'SaleCancelled',
      saleId: this.id,
      reason,
      timestamp: new Date(),
      eventId: randomUUID(),
    }
  }
}

// Domain Events
export interface SaleItemAdded {
  type: 'SaleItemAdded'
  saleId: string
  item: SaleItem
  timestamp: Date
  eventId: string
}

export interface ItemRemoved {
  type: 'ItemRemoved'
  saleId: string
  productId: string
  quantity: number
  timestamp: Date
  eventId: string
}

export interface SaleCompleted {
  type: 'SaleCompleted'
  saleId: string
  total: Decimal
  itemCount: number
  cashierId: string
  timestamp: Date
  eventId: string
}

export interface SaleCancelled {
  type: 'SaleCancelled'
  saleId: string
  reason: string
  timestamp: Date
  eventId: string
}