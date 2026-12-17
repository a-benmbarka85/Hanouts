/**
 * Payment Button Component - Hanout POS UI
 * Design System: Master.md tokens
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { Pressable, Text, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { formatCurrency } from '../../i18n'
import { colors } from '../../theme/colors'

interface PaymentButtonProps {
  amount: number
  onPress: () => void
  variant?: 'primary' | 'secondary'
  disabled?: boolean
  testID?: string
}

export function PaymentButton({
  amount,
  onPress,
  variant = 'primary',
  disabled = false,
  testID,
}: PaymentButtonProps) {
  const { t } = useTranslation()
  const isPrimary = variant === 'primary'
  const formattedAmount = formatCurrency(amount)

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : styles.secondary,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${t('payment.pay')} ${formattedAmount}`}>
      <View style={styles.container}>
        <Text style={[styles.label, isPrimary && styles.primaryText]}>
          {t('payment.pay')}
        </Text>
        <Text style={[styles.amount, isPrimary && styles.primaryText]}>
          {formattedAmount}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    minWidth: 120,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: colors.success,
  },
  secondary: {
    backgroundColor: colors.bgCard,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.8,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  primaryText: {
    color: colors.buttonText,
  },
  amount: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: ' monospace',
  },
})

export default PaymentButton