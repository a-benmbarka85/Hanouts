/**
 * Port Interface - Hexagonal Architecture
 * Defines the contract for Customer persistence
 */

import { Customer } from '../domain/customer/Customer'

export interface CustomerRepository {
  findById(id: string, tenantId?: string): Promise<Customer | null>

  findByPhone(phone: string, tenantId?: string): Promise<Customer | null>

  save(customer: Customer): Promise<void>

  findWithBalance(
    tenantId: string,
    options?: { limit?: number; offset?: number; status?: string }
  ): Promise<Customer[]>

  getTotalDebt(tenantId: string): Promise<number>

  exists(id: string, tenantId?: string): Promise<boolean>
}

export interface Debt {
  id: string
  customerId: string
  amount: number
  status: 'PENDING' | 'PAID' | 'OVERDUE' | 'CANCELLED'
  description?: string
  dueDate?: Date
  createdAt: Date
}

export interface Payment {
  id: string
  customerId: string
  amount: number
  method: 'CASH' | 'CARD' | 'MOBILE' | 'BANK_TRANSFER'
  reference?: string
  notes?: string
  createdAt: Date
}