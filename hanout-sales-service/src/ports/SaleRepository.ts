/**
 * Port Interface - Sale Repository
 * Hexagonal Architecture: Sales Context
 */

import { Sale } from '../domain/sale/Sale'

export interface SaleRepository {
  findById(id: string, tenantId?: string): Promise<Sale | null>

  findByStatus(
    tenantId: string,
    status: 'CREATED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED',
    options?: { limit?: number; offset?: number }
  ): Promise<Sale[]>

  save(sale: Sale): Promise<void>

  findActiveSales(tenantId: string): Promise<Sale[]>

  exists(id: string, tenantId?: string): Promise<boolean>
}