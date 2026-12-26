/**
 * Sale Status - Enum
 * Finite State Machine for Sale lifecycle
 */

export enum SaleStatus {
  CREATED = 'CREATED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}