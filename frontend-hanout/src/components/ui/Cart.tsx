/**
 * Cart Component - Hanout POS UI
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { View, Text, FlatList, StyleSheet } from 'react-native'
import { Decimal } from 'decimal.js'
import { useTranslation } from 'react-i18next'
import CartItem from './CartItem'
import { formatCurrency } from '../../services/i18n'

export interface CartItemType {
  index: number
  productName: string
  quantity: number
  unitPrice: Decimal | string | number
  total: Decimal | string | number
}

interface CartProps {
  items: CartItemType[]
  onRemove: (index: number) => void
  onUpdateQuantity: (index: number, quantity: number) => void
}

export function Cart({ items, onRemove, onUpdateQuantity }: CartProps) {
  const { t } = useTranslation()

  const calculateTotal = () => {
    return items.reduce((sum, item) => {
      const total = item.total instanceof Decimal ? item.total : new Decimal(item.total)
      return sum.plus(total)
    }, new Decimal(0))
  }

  const total = calculateTotal()

  const renderItem = ({ item }: { item: CartItemType }) => (
    <CartItem
      index={item.index}
      productName={item.productName}
      quantity={item.quantity}
      unitPrice={item.unitPrice}
      total={item.total}
      onRemove={onRemove}
      onUpdateQuantity={onUpdateQuantity}
    />
  )

  if (items.length === 0) {
    return (
      <View style={styles.emptyCart}>
        <Text style={styles.emptyCartText}>{t('cart.empty')}</Text>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        renderItem={renderItem}
        keyExtractor={(item) => item.index.toString()}
        contentContainerStyle={styles.list}
      />

      <View style={styles.totalContainer}>
        <Text style={styles.totalLabel}>{t('cart.total')}:</Text>
        <Text style={styles.totalValue}>{formatCurrency(total.toNumber())}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    padding: 16,
  },
  totalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderColor: '#E5E0D8',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#16A34A',
  },
  emptyCart: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyCartText: {
    fontSize: 16,
    color: '#6B7280',
  },
})

export default Cart