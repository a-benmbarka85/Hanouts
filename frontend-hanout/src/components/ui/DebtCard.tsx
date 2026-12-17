/**
 * Debt Card Component - Hanout POS UI
 * Design System: Master.md tokens
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { View, Text, StyleSheet } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useRTL } from '../../hooks/useRTL'
import { formatCurrency } from '../../i18n'

interface DebtCardProps {
  customerName: string
  currentDebt: number
  creditLimit: number
  phoneNumber: string
  status: 'active' | 'pending' | 'overdue'
}

export function DebtCard({
  customerName,
  currentDebt,
  creditLimit,
  phoneNumber,
  status,
}: DebtCardProps) {
  const { t } = useTranslation()
  const { directionStyle } = useRTL()

  const getStatusColor = () => {
    switch (status) {
      case 'active':
        return '#16A34A' // verde
      case 'pending':
        return '#F59E0B' // ámbar
      case 'overdue':
        return '#DC2626' // rojo
      default:
        return '#16A34A'
    }
  }

  const availableCredit = creditLimit - currentDebt

  const getStatusLabel = () => {
    return t(`status.${status}`)
  }

  return (
    <View style={[styles.card, directionStyle]}>
      <View style={styles.header}>
        <Text style={styles.customerName}>{customerName}</Text>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor() }]}>
          <Text style={styles.statusText}>
            {getStatusLabel()}
          </Text>
        </View>
      </View>

      <Text style={styles.phoneNumber}>{t('phone')}: {phoneNumber}</Text>

      <View style={styles.balanceRow}>
        <View style={styles.balanceItem}>
          <Text style={styles.balanceLabel}>{t('customers.current_debt')}</Text>
          <Text style={styles.balanceValue}>{formatCurrency(currentDebt)}</Text>
        </View>
        <View style={styles.balanceItem}>
          <Text style={styles.balanceLabel}>{t('customers.available_credit')}</Text>
          <Text style={[styles.balanceValue, availableCredit > 0 ? styles.positive : styles.negative]}>
            {formatCurrency(availableCredit)}
          </Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E0D8',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  customerName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  phoneNumber: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  balanceItem: {
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
    textAlign: 'center',
  },
  balanceValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  positive: {
    color: '#16A34A',
  },
  negative: {
    color: '#DC2626',
  },
})

export default DebtCard