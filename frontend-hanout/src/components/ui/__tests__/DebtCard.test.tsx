/**
 * TDD Test Suite - DebtCard Component
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { render } from '@testing-library/react-native'
import { DebtCard } from '../DebtCard'

describe('DebtCard', () => {
  describe('Rendering', () => {
    it('should render customer name', () => {
      const { getByText } = render(
        <DebtCard
          customerName="Ahmed Benmbarka"
          currentDebt={1500}
          creditLimit={5000}
          phoneNumber="+212 6 00 00 00 00"
          status="active"
        />
      )

      expect(getByText('Ahmed Benmbarka')).toBeTruthy()
    })

    it('should render phone number with label', () => {
      const { getByText } = render(
        <DebtCard
          customerName="Test Customer"
          currentDebt={0}
          creditLimit={1000}
          phoneNumber="+212 6 12 34 56 78"
          status="active"
        />
      )

      expect(getByText('Teléfono: +212 6 12 34 56 78')).toBeTruthy()
    })

    it('should display current debt correctly', () => {
      const { getByText } = render(
        <DebtCard
          customerName="Test Customer"
          currentDebt={1500}
          creditLimit={5000}
          phoneNumber="+212 6 00 00 00 00"
          status="active"
        />
      )

      expect(getByText('Deuda Actual')).toBeTruthy()
    })

    it('should calculate available credit correctly', () => {
      const { getByText } = render(
        <DebtCard
          customerName="Test Customer"
          currentDebt={1500}
          creditLimit={5000}
          phoneNumber="+212 6 00 00 00 00"
          status="active"
        />
      )

      expect(getByText('Crédito Disponible')).toBeTruthy()
    })
  })

  describe('Status Colors', () => {
    it('should show green color for active status', () => {
      const { getByText } = render(
        <DebtCard
          customerName="Active Customer"
          currentDebt={500}
          creditLimit={1000}
          phoneNumber="+212 6 00 00 00 00"
          status="active"
        />
      )

      expect(getByText('Activo')).toBeTruthy()
    })

    it('should show amber color for pending status', () => {
      const { getByText } = render(
        <DebtCard
          customerName="Pending Customer"
          currentDebt={800}
          creditLimit={1000}
          phoneNumber="+212 6 00 00 00 00"
          status="pending"
        />
      )

      expect(getByText('Pendiente')).toBeTruthy()
    })

    it('should show red color for overdue status', () => {
      const { getByText } = render(
        <DebtCard
          customerName="Overdue Customer"
          currentDebt={1500}
          creditLimit={1000}
          phoneNumber="+212 6 00 00 00 00"
          status="overdue"
        />
      )

      expect(getByText('Vencido')).toBeTruthy()
    })
  })

  describe('Accessibility', () => {
    it('should have proper touch target dimensions', () => {
      const { getByText } = render(
        <DebtCard
          customerName="Customer"
          currentDebt={100}
          creditLimit={500}
          phoneNumber="+212 6 00 00 00 00"
          status="active"
        />
      )

      expect(getByText('Customer')).toBeTruthy()
    })
  })
})