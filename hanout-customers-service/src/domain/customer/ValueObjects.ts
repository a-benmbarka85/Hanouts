/**
 * Value Objects - DDD Pattern
 * Immutable identity-free objects
 */

import { Decimal } from 'decimal.js'
import { z } from 'zod'

export class Money {
  public readonly amount: Decimal
  public readonly currency: string = 'MAD'

  constructor(amount: Decimal | string | number) {
    if (typeof amount === 'string' || typeof amount === 'number') {
      this.amount = new Decimal(amount)
    } else {
      this.amount = amount
    }

    if (this.amount.isNegative()) {
      throw new Error('AMOUNT_CANNOT_BE_NEGATIVE')
    }
  }

  add(other: Money): Money {
    return new Money(this.amount.plus(other.amount))
  }

  subtract(other: Money): Money {
    const result = this.amount.minus(other.amount)
    if (result.isNegative()) {
      throw new Error('SUBTRACTION_RESULTS_IN_NEGATIVE')
    }
    return new Money(result)
  }

  isGreaterThanOrEqualTo(other: Money): boolean {
    return this.amount.gte(other.amount)
  }

  isGreaterThan(other: Money): boolean {
    return this.amount.gt(other.amount)
  }

  isPositive(): boolean {
    return this.amount.isGreaterThan(0)
  }

  toNumber(): number {
    return this.amount.toNumber()
  }

  toString(): string {
    return this.amount.toFixed(2)
  }
}

export class PhoneNumber {
  public readonly value: string
  private static readonly MOROCCAN_PHONE_REGEX = /^\+212[567]\d{8}$/

  constructor(value: string) {
    const cleaned = value.trim().replace(/\s+/g, '')
    if (!PhoneNumber.MOROCCAN_PHONE_REGEX.test(cleaned)) {
      throw new Error('INVALID_PHONE_NUMBER')
    }
    this.value = cleaned
  }

  toString(): string {
    return this.value
  }
}

export const MoneySchema = z.object({
  amount: z.union([z.string(), z.number()]).transform((v) => new Decimal(v)),
})

export const PhoneNumberSchema = z.string().regex(/^\+212[567]\d{8}$/)