/**
 * Customer Aggregate Root - DDD Pattern
 * Implements: addDebt, makePayment, getAvailableCredit
 */

import { Decimal } from 'decimal.js'
import { v7 as uuidv7 } from 'uuid'
import { Money, PhoneNumber } from './ValueObjects'

export class Customer {
  public readonly id: string
  public readonly name: string
  public readonly phone: PhoneNumber
  public readonly tenantId: string
  public readonly createdAt: Date
  private debtAmount: Money = new Money(0)
  private readonly _creditLimit: Money

  constructor(params: {
    id?: string
    name: string
    phone: string | PhoneNumber
    tenantId: string
    creditLimit: number | string | Decimal
  }) {
    this.id = params.id || uuidv7()
    this.name = params.name
    this.phone = typeof params.phone === 'string' ? new PhoneNumber(params.phone) : params.phone
    this.tenantId = params.tenantId
    this.createdAt = new Date()
    this._creditLimit = new Money(params.creditLimit)
  }

  get creditLimit(): Money {
    return this._creditLimit
  }

  get currentDebt(): Money {
    return this.debtAmount
  }

  get availableCredit(): Money {
    return this._creditLimit.subtract(this.debtAmount)
  }

  addDebt(amount: number | string | Decimal, description?: string): DebtAdded {
    if (amount instanceof Decimal || typeof amount === 'number' || typeof amount === 'string') {
      const debtMoney = new Money(amount)
      if (this.debtAmount.add(debtMoney).isGreaterThan(this._creditLimit)) {
        throw new Error('DEBT_LIMIT_EXCEEDED')
      }
      this.debtAmount = this.debtAmount.add(debtMoney)
      return {
        type: 'DebtAdded',
        aggregateId: this.id,
        amount: debtMoney.amount,
        description,
        timestamp: new Date(),
        eventId: uuidv7(),
      }
    }
    throw new Error('INVALID_AMOUNT')
  }

  makePayment(amount: number | string | Decimal): PaymentMade {
    const paymentMoney = new Money(amount)
    if (!paymentMoney.isPositive()) {
      throw new Error('PAYMENT_MUST_BE_POSITIVE')
    }

    const newDebt = this.debtAmount.amount.minus(paymentMoney.amount)
    if (newDebt.isNegative()) {
      throw new Error('PAYMENT_EXCEEDS_DEBT')
    }

    this.debtAmount = new Money(newDebt)

    return {
      type: 'PaymentMade',
      aggregateId: this.id,
      amount: paymentMoney.amount,
      timestamp: new Date(),
      eventId: uuidv7(),
    }
  }
}

export interface DebtAdded {
  type: 'DebtAdded'
  aggregateId: string
  amount: Decimal
  description?: string
  timestamp: Date
  eventId: string
}

export interface PaymentMade {
  type: 'PaymentMade'
  aggregateId: string
  amount: Decimal
  timestamp: Date
  eventId: string
}