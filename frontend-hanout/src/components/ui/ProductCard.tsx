/**
 * Product Card Component - Hanout POS UI
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { View, Text, StyleSheet, Pressable, Image } from 'react-native'
import { Decimal } from 'decimal.js'
import { useTranslation } from 'react-i18next'
import { formatCurrency } from '../../services/i18n'
import { colors } from '../../theme/colors'

interface ProductCardProps {
  id: string
  name: string
  price: Decimal | string | number
  barcode: string
  quantity: number
  onSelect: (productId: string) => void
  showQuantity?: boolean
}

export function ProductCard({
  id,
  name,
  price,
  barcode,
  quantity,
  onSelect,
  showQuantity = true,
}: ProductCardProps) {
  const { t } = useTranslation()

  const priceDecimal = price instanceof Decimal ? price : new Decimal(price)
  const priceStr = formatCurrency(priceDecimal.toNumber())

  return (
    <Pressable
      onPress={() => onSelect(id)}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${priceStr}`}>
      <View style={styles.imageContainer}>
        <Pressable
          accessibilityLabel={t('search.add_product')}
          accessibilityRole="button">
          <Text aria-hidden style={styles.productIcon}>📦</Text>
        </Pressable>
      </View>

      <View style={styles.infoContainer}>
        <Text style={styles.productName} numberOfLines={1}>{name}</Text>
        <Text style={styles.barcode}>{barcode}</Text>
        <Text style={styles.price}>{priceStr}</Text>
      </View>

      {showQuantity && (
        <View style={styles.quantityContainer}>
          <Text style={styles.quantityLabel}>{quantity}</Text>
          <Text style={styles.quantityLabel}>✕</Text>
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.bgCard,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
  imageContainer: {
    width: 48,
    height: 48,
    borderRadius: 4,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  productIcon: {
    fontSize: 24,
  },
  infoContainer: {
    flex: 1,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  barcode: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 4,
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.success,
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityLabel: {
    fontSize: 12,
    color: colors.textMuted,
  },
})

export default ProductCard