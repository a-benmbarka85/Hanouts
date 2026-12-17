/**
 * Cart Item Component - Hanout POS UI
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { View, Text, StyleSheet, Pressable } from 'react-native'
import { Decimal } from 'decimal.js'
import { useTranslation } from 'react-i18next'

interface CartItemProps {
  index: number
  productName: string
  quantity: number
  unitPrice: Decimal | string | number
  total: Decimal | string | number
  onRemove: (index: number) => void
  onUpdateQuantity: (index: number, quantity: number) => void
}

export function CartItem({
  index,
  productName,
  quantity,
  unitPrice,
  total,
  onRemove,
  onUpdateQuantity,
}: CartItemProps) {
  const { t } = useTranslation()

  const unitPriceStr = unitPrice instanceof Decimal ? unitPrice.toString() : String(unitPrice)
  const totalStr = total instanceof Decimal ? total.toString() : String(total)

  const handleIncrement = () => {
    onUpdateQuantity(index, quantity + 1)
  }

  const handleDecrement = () => {
    if (quantity > 1) {
      onUpdateQuantity(index, quantity - 1)
    }
  }

  return (
    <View style={styles.itemContainer}>
      <View style={styles.itemInfo}>
        <Text style={styles.productName} numberOfLines={1}>{productName}</Text>
        <Text style={styles.price}>
          {unitPriceStr} MAD · {t('cart.quantity')}: {quantity}
        </Text>
      </View>

      <View style={styles.itemActions}>
        <Pressable
          onPress={handleDecrement}
          style={({ pressed }) => [styles.qtyButton, pressed && styles.pressed]}
          accessibilityLabel={`${t('cart.quantity')} - ${quantity - 1}`}>
          <Text style={styles.qtyButtonLabel}>-</Text>
        </Pressable>

        <Text style={styles.qtyLabel}>{quantity}</Text>

        <Pressable
          onPress={handleIncrement}
          style={({ pressed }) => [styles.qtyButton, pressed && styles.pressed]}
          accessibilityLabel={`${t('cart.quantity')} + ${quantity + 1}`}>
          <Text style={styles.qtyButtonLabel}>+</Text>
        </Pressable>
      </View>

      <View style={styles.totalContainer}>
        <Text style={styles.totalLabel}>{t('cart.total')}:</Text>
        <Text style={styles.totalValue}>{totalStr} MAD</Text>
      </View>

      <Pressable
        onPress={() => onRemove(index)}
        style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
        accessibilityLabel={t('cart.remove')}>
        <Text style={styles.removeButtonLabel}>✕</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E0D8',
  },
  itemInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  price: {
    fontSize: 12,
    color: '#6B7280',
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  qtyButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#0F7661',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  qtyButtonLabel: {
    fontSize: 16,
    color: '#0F7661',
    fontWeight: '600',
  },
  qtyLabel: {
    fontSize: 14,
    marginHorizontal: 8,
    color: '#1F2937',
  },
  totalContainer: {
    alignItems: 'flex-end',
    marginRight: 8,
  },
  totalLabel: {
    fontSize: 10,
    color: '#6B7280',
  },
  totalValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#16A34A',
  },
  removeButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeButtonLabel: {
    fontSize: 16,
    color: '#DC2626',
    fontWeight: '600',
  },
})

export default CartItem