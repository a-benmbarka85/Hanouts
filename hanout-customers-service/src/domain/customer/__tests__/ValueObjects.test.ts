/**
 * TDD Test Suite - Value Objects
 * Tests Money and PhoneNumber with edge cases
 */

import { describe, it, expect } from 'vitest'
import { Decimal } from 'decimal.js'
import { Money, PhoneNumber } from '../ValueObjects'

describe('Money Value Object', () => {
  describe('Constructor', () => {
    it('should create Money from number', () => {
      const money = new Money(499.5)

      expect(money.amount).toEqual(new Decimal('499.50'))
      expect(money.currency).toBe('MAD')
    })

    it('should create Money from string', () => {
      const money = new Money('499.50')

      expect(money.amount).toEqual(new Decimal('499.50'))
    })

    it('should create Money from Decimal', () => {
      const money = new Money(new Decimal('499.50'))

      expect(money.amount).toEqual(new Decimal('499.50'))
    })

    it('should reject negative amount', () => {
      expect(() => new Money(-100)).toThrow('AMOUNT_CANNOT_BE_NEGATIVE')
    })
  })

  describe('add', () => {
    it('should add two Money values', () => {
      const money1 = new Money(500)
      const money2 = new Money(250)

      const result = money1.add(money2)

      expect(result.amount).toEqual(new Decimal('750'))
    })

    it('should preserve original values (immutable)', () => {
      const money1 = new Money(500)
      const money2 = new Money(250)

      money1.add(money2)

      expect(money1.amount).toEqual(new Decimal('500'))
      expect(money2.amount).toEqual(new Decimal('250'))
    })
  })

  describe('subtract', () => {
    it('should subtract money values', () => {
      const money1 = new Money(1000)
      const money2 = new Money(250)

      const result = money1.subtract(money2)

      expect(result.amount).toEqual(new Decimal('750'))
    })

    it('should reject subtraction resulting in negative', () => {
      const money1 = new Money(100)
      const money2 = new Money(200)

      expect(() => money1.subtract(money2)).toThrow('SUBTRACTION_RESULTS_IN_NEGATIVE')
    })
  })

  describe('comparison', () => {
    it('should detect greater than or equal', () => {
      const money1 = new Money(500)
      const money2 = new Money(300)

      expect(money1.isGreaterThanOrEqualTo(money2)).toBe(true)
    })

    it('should detect less than', () => {
      const money1 = new Money(300)
      const money2 = new Money(500)

      expect(money1.isGreaterThanOrEqualTo(money2)).toBe(false)
    })

    it('should detect positive', () => {
      const money = new Money(100)

      expect(money.isPositive()).toBe(true)
    })

    it('should detect non-positive with zero', () => {
      const money = new Money(0)

      expect(money.isPositive()).toBe(false)
    })
  })

  describe('toNumber', () => {
    it('should convert to number', () => {
      const money = new Money(499.50)

      expect(money.toNumber()).toBe(499.5)
    })
  })
})

describe('PhoneNumber Value Object', () => {
  describe('Constructor', () => {
    it('should accept valid Moroccan phone', () => {
      const phone = new PhoneNumber('+212600000000')

      expect(phone.value).toBe('+212600000000')
    })

    it('should normalize phone with spaces', () => {
      const phone = new PhoneNumber('+212 6 00 00 00 00')

      expect(phone.toString()).toBe('+212600000000')
    })

    it('should accept all valid prefixes (5, 6, 7)', () => {
      const phone5 = new PhoneNumber('+212500000000')
      const phone6 = new PhoneNumber('+212600000000')
      const phone7 = new PhoneNumber('+212700000000')

      expect(phone5.value).toBe('+212500000000')
      expect(phone6.value).toBe('+212600000000')
      expect(phone7.value).toBe('+212700000000')
    })

    it('should reject invalid prefix', () => {
      expect(() => new PhoneNumber('+212800000000')).toThrow('INVALID_PHONE_NUMBER')
    })

    it('should reject non-Moroccan country code', () => {
      expect(() => new PhoneNumber('+213600000000')).toThrow('INVALID_PHONE_NUMBER')
    })

    it('should reject too short number', () => {
      expect(() => new PhoneNumber('+212600000')).toThrow('INVALID_PHONE_NUMBER')
    })
  })
})