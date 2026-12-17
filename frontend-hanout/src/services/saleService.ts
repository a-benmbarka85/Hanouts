/**
 * Sale Service - React Native Client
 * Hanout POS Frontend
 * Manages sale state locally before API integration
 */

import { Decimal } from 'decimal.js'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface CartItem {
  productId: string
  productName: string
  quantity: number
  unitPrice: Decimal
  total: Decimal
}

interface SerializedCartItem {
  productId: string
  productName: string
  quantity: number
  unitPrice: string | number
  total: string | number
}

interface SerializedSale {
  id: string
  tenantId: string
  cashierId: string
  customerName?: string
  items: SerializedCartItem[]
  status: string
  total: string | number
  createdAt: string
  completedAt?: string
}

export interface Sale {
  id: string
  tenantId: string
  cashierId: string
  customerName?: string
  items: CartItem[]
  status: 'CREATED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  total: Decimal
  createdAt: Date
  completedAt?: Date
}

const SALE_STATE_KEY = '@hanout/current_sale'

export class SaleService {
  private currentSale: Sale | null = null
  private listeners: Set<(sale: Sale | null) => void> = new Set()

  constructor() {
    this.loadState()
  }

  private async loadState() {
    try {
      const stored = await AsyncStorage.getItem(SALE_STATE_KEY)
      if (stored) {
        const data: SerializedSale = JSON.parse(stored)
        const status: Sale['status'] = data.status as Sale['status']
        this.currentSale = {
          ...data,
          items: data.items.map((item) => ({
            ...item,
            unitPrice: new Decimal(item.unitPrice),
            total: new Decimal(item.total),
          })),
          total: new Decimal(data.total),
          createdAt: new Date(data.createdAt),
          completedAt: data.completedAt ? new Date(data.completedAt) : undefined,
          status,
        }
      }
    } catch (error) {
      console.error('Failed to load sale state:', error)
    }
  }

  private saveState() {
    if (this.currentSale) {
      AsyncStorage.setItem(SALE_STATE_KEY, JSON.stringify(this.currentSale)).catch(console.error)
    }
  }

  private notifyListeners() {
    this.listeners.forEach(listener => listener(this.currentSale))
  }

  subscribe(listener: (sale: Sale | null) => void) {
    this.listeners.add(listener)
    listener(this.currentSale)
    return () => this.listeners.delete(listener)
  }

  async startSale(tenantId: string, cashierId: string, customerName?: string): Promise<Sale> {
    const sale: Sale = {
      id: this.generateId(),
      tenantId,
      cashierId,
      customerName,
      items: [],
      status: 'IN_PROGRESS',
      total: new Decimal(0),
      createdAt: new Date(),
    }
    this.currentSale = sale
    this.saveState()
    this.notifyListeners()
    return sale
  }

  async addItem(
    productId: string,
    productName: string,
    price: Decimal | string | number,
    quantity: number = 1
  ): Promise<Sale> {
    if (!this.currentSale) {
      throw new Error('NO_ACTIVE_SALE')
    }

    if (quantity <= 0) {
      throw new Error('INVALID_QUANTITY')
    }

    const unitPrice = price instanceof Decimal ? price : new Decimal(price)
    const item: CartItem = {
      productId,
      productName,
      quantity,
      unitPrice,
      total: unitPrice.times(quantity),
    }

    this.currentSale.items.push(item)
    this.currentSale.total = this.currentSale.items.reduce((sum, i) => sum.plus(i.total), new Decimal(0))
    this.saveState()
    this.notifyListeners()
    return this.currentSale
  }

  async removeItem(itemIndex: number): Promise<Sale> {
    if (!this.currentSale || itemIndex < 0 || itemIndex >= this.currentSale.items.length) {
      throw new Error('INVALID_ITEM_INDEX')
    }

    this.currentSale.items.splice(itemIndex, 1)
    this.currentSale.total = this.currentSale.items.reduce((sum, i) => sum.plus(i.total), new Decimal(0))
    this.saveState()
    this.notifyListeners()
    return this.currentSale
  }

  async updateQuantity(itemIndex: number, newQuantity: number): Promise<Sale> {
    if (!this.currentSale || itemIndex < 0 || itemIndex >= this.currentSale.items.length) {
      throw new Error('INVALID_ITEM_INDEX')
    }

    if (newQuantity <= 0) {
      throw new Error('INVALID_QUANTITY')
    }

    const item = this.currentSale.items[itemIndex]
    item.quantity = newQuantity
    item.total = item.unitPrice.times(newQuantity)
    this.currentSale.total = this.currentSale.items.reduce((sum, i) => sum.plus(i.total), new Decimal(0))
    this.saveState()
    this.notifyListeners()
    return this.currentSale
  }

  async completeSale(): Promise<Sale> {
    if (!this.currentSale) {
      throw new Error('NO_ACTIVE_SALE')
    }

    this.currentSale.status = 'COMPLETED'
    this.currentSale.completedAt = new Date()
    this.saveState()
    this.notifyListeners()
    return this.currentSale
  }

  async cancelSale(): Promise<void> {
    if (this.currentSale) {
      this.currentSale.status = 'CANCELLED'
      this.saveState()
      this.notifyListeners()
    }
  }

  clearSale(): void {
    this.currentSale = null
    AsyncStorage.removeItem(SALE_STATE_KEY).catch(console.error)
    this.notifyListeners()
  }

  get current(): Sale | null {
    return this.currentSale
  }

  get itemCount(): number {
    return this.currentSale?.items.length ?? 0
  }

  private generateId(): string {
    // Use crypto.randomUUID for secure ID generation
    // Fallback to timestamp-based ID for environments without crypto support
    try {
      return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    } catch {
      return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    }
  }
}

export const saleService = new SaleService()