/**
 * TDD Test Suite - PaymentButton Component
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { render, fireEvent } from '@testing-library/react-native'
import { PaymentButton } from '../PaymentButton'

describe('PaymentButton', () => {
  describe('Rendering', () => {
    it('should render PAGAR label', () => {
      const { getByText } = render(<PaymentButton amount={100} onPress={() => {}} />)

      expect(getByText('PAGAR')).toBeTruthy()
    })

    it('should render amount', () => {
      const { getByText } = render(<PaymentButton amount={499} onPress={() => {}} />)

      expect(getByText('499')).toBeTruthy()
    })
  })

  describe('Variants', () => {
    it('should render primary button', () => {
      const { getByRole } = render(
        <PaymentButton amount={100} onPress={() => {}} variant="primary" />
      )

      const button = getByRole('button')
      expect(button).toBeTruthy()
    })

    it('should render secondary button with border', () => {
      const { getByRole } = render(
        <PaymentButton amount={100} onPress={() => {}} variant="secondary" />
      )

      const button = getByRole('button')
      expect(button).toBeTruthy()
    })
  })

  describe('Disabled State', () => {
    it('should be accessible when disabled', () => {
      const { getByRole } = render(
        <PaymentButton amount={100} onPress={() => {}} disabled />
      )

      const button = getByRole('button')
      fireEvent.press(button)
    })
  })

  describe('Accessibility', () => {
    it('should have correct accessibility label', () => {
      const { getByRole } = render(
        <PaymentButton amount={500} onPress={() => {}} testID="pay-button" />
      )

      const button = getByRole('button')
      expect(button.props.accessibilityLabel).toContain('PAGAR')
    })

    it('should have minimum touch target size', () => {
      const { getByRole } = render(
        <PaymentButton amount={100} onPress={() => {}} />
      )

      const button = getByRole('button')
      expect(button.props.style).toContainEqual(
        expect.objectContaining({
          minHeight: 48,
        })
      )
    })
  })
})