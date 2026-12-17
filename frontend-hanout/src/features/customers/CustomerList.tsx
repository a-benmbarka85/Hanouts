/**
 * Customer List Component - Hanout POS UI
 * Design System: Master.md tokens
 * WCAG 2.2 AA Compliant, RTL Support
 */

import { FlatList, View, Text, StyleSheet, Pressable, ScrollView } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useRTL } from '../../hooks/useRTL'
import { DebtCard } from '../../components/ui/DebtCard'
import { PaymentButton } from '../../components/ui/PaymentButton'

interface Customer {
  id: string
  name: string
  phone: string
  currentDebt: number
  creditLimit: number
  status: 'active' | 'pending' | 'overdue'
}

interface CustomerListProps {
  customers: Customer[]
  onPayment: (customerId: string, amount: number) => void
  onAddDebt: (customerId: string) => void
}

export function CustomerList({ customers, onPayment, onAddDebt }: CustomerListProps) {
  const { t } = useTranslation()
  const { directionStyle } = useRTL()

  return (
    <ScrollView style={[styles.container, directionStyle]} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{t('customers.credit_title')}</Text>

      {customers.map((customer) => (
        <View key={customer.id} style={styles.customerItem}>
          <DebtCard
            customerName={customer.name}
            currentDebt={customer.currentDebt}
            creditLimit={customer.creditLimit}
            phoneNumber={customer.phone}
            status={customer.status}
          />

          <View style={styles.actionsRow}>
            <Pressable
              style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
              onPress={() => onAddDebt(customer.id)}>
              <Text style={styles.actionText}>{t('customers.advance')}</Text>
            </Pressable>

            <PaymentButton
              amount={Math.round(customer.currentDebt)}
              onPress={() => onPayment(customer.id, Math.round(customer.currentDebt))}
              variant="primary"
              testID={`pay-${customer.id}`}
            />
          </View>
        </View>
      ))}

      {customers.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>{t('customers.empty_state')}</Text>
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAF5',
  },
  content: {
    padding: 16,
    paddingBottom: 80,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 16,
    textAlign: 'center',
  },
  customerItem: {
    marginBottom: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#0F7661',
    borderRadius: 8,
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionPressed: {
    opacity: 0.8,
  },
  actionText: {
    color: '#0F7661',
    fontWeight: '600',
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    color: '#6B7280',
    fontSize: 16,
  },
})