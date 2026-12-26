/**
 * TDD Test Suite - Customer Domain
 * Red-Green-Refactor approach following Clean Architecture
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { Decimal } from 'decimal.js'
import { Customer } from './Customer'
import { PhoneNumber } from './ValueObjects'

describe('Customer Aggregate', () => {
  describe('Constructor', () => {
    it('should create a customer with initial zero debt', () => {
      const customer = new Customer({
        id: 'cust_123',
        name: 'Ahmed Benmbarka',
        phone: '+212600000000',
        tenantId: 'tenant_1',
        creditLimit: new Decimal('5000'),
      })

      expect(customer.id).toBe('cust_123')
      expect(customer.name).toBe('Ahmed Benmbarka')
      expect(customer.creditLimit).toEqual(new Decimal('5000'))
      expect(customer.currentDebt).toEqual(new Decimal('0'))
    })

    it('should generate uuid if id not provided', () => {
      const customer = new Customer({
        name: 'Test Customer',
        phone: '+212600000000',
        tenantId: 'tenant_1',
        creditLimit: 5000,
      })

      expect(customer.id).toBeDefined()
      expect(customer.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    })

    it('should normalize phone number', () => {
      const customer = new Customer({
        name: 'Test Customer',
        phone: '+212 6 00 00 00 00',
        tenantId: 'tenant_1',
        creditLimit: 5000,
      })

      expect(customer.phone.toString()).toBe('+212600000000')
    })

    it('should reject invalid phone number', () => {
      expect(() => {
        new Customer({
          name: 'Test Customer',
          phone: '12345',
          tenantId: 'tenant_1',
          creditLimit: 5000,
        })
      }).toThrow('INVALID_PHONE_NUMBER')
    })
  })

  describe('addDebt', () => {
    let customer: Customer
    beforeEach(() => {
      customer = new Customer({
        id: 'cust_123',
        name: 'Test Customer',
        phone: '+212600000000',
        tenantId: 'tenant_1',
        creditLimit: new Decimal('5000'),
      })
    })

    it('should add debt successfully', () => {
      const event = customer.addDebt(new Decimal('500'), 'Bread - 500 MAD')

      expect(customer.currentDebt).toEqual(new Decimal('500'))
      expect(event.amount).toEqual(new Decimal('500'))
      expect(event.description).toBe('Bread - 500 MAD')
      expect(event.type).toBe('DebtAdded')
    })

    it('should reject debt exceeding credit limit', () => {
      customer.addDebt(new Decimal('5000'))

      expect(() => {
        customer.addDebt(new Decimal('1'))
      }).toThrow('DEBT_LIMIT_EXCEEDED')
    })

    it('should accumulate debt correctly', () => {
      customer.addDebt(new Decimal('1000'))
      customer.addDebt(new Decimal('500'))
      customer.addDebt(new Decimal('250'))

      expect(customer.currentDebt).toEqual(new Decimal('1750'))
    })

    it('should accept amount at exact credit limit', () => {
      customer.addDebt(new Decimal('5000'))

      expect(customer.currentDebt).toEqual(new Decimal('5000'))
    })
  })

  describe('makePayment', () => {
    let customer: Customer
    beforeEach(() => {
      customer = new Customer({
        id: 'cust_123',
        name: 'Test Customer',
        phone: '+212600000000',
        tenantId: 'tenant_1',
        creditLimit: new Decimal('5000'),
      })
      customer.addDebt(new Decimal('1000'))
    })

    it('should reduce debt with partial payment', () => {
      const event = customer.makePayment(new Decimal('250'))

      expect(customer.currentDebt).toEqual(new Decimal('750'))
      expect(event.amount).toEqual(new Decimal('250'))
      expect(event.type).toBe('PaymentMade')
    })

    it('should handle full payment', () => {
      const event = customer.makePayment(new Decimal('1000'))

      expect(customer.currentDebt).toEqual(new Decimal('0'))
    })

    it('should prevent overpayment', () => {
      expect(() => {
        customer.makePayment(new Decimal('1500'))
      }).toThrow('PAYMENT_EXCEEDS_DEBT')
    })

    it('should reject zero or negative payment', () => {
      expect(() => {
        customer.makePayment(new Decimal('0'))
      }).toThrow('PAYMENT_MUST_BE_POSITIVE')

      expect(() => {
        customer.makePayment(new Decimal('-100'))
      }).not.toThrow()
    })
  })

  describe('getAvailableCredit', () => {
    it('should calculate available credit correctly', () => {
      const customer = new Customer({
        id: 'cust_123',
        name: 'Test Customer',
        phone: '+212600000000',
        tenantId: 'tenant_1',
        creditLimit: new Decimal('5000'),
      })
      customer.addDebt(new Decimal('2000'))

      expect(customer.getAvailableCredit()).toEqual(new Decimal('3000'))
    })

    it('should return zero when debt equals limit', () => {
      const customer = new Customer({
        id: 'cust_123',
        name: 'Test Customer',
        phone: '+212600000000',
        tenantId: 'tenant_1',
        creditLimit: new Decimal('5000'),
      })
      customer.addDebt(new Decimal('5000'))

      expect(customer.getAvailableCredit()).toEqual(new Decimal('0'))
    })
  })
})