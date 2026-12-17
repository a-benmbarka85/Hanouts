/**
 * POS Screen - Hanout POS UI
 * Design System: Master.md tokens
 * WCAG 2.2 AA Compliant, RTL Support
 */

import { View, Text, StyleSheet, Pressable, FlatList, TextInput, ScrollView, Modal, Alert, ActivityIndicator } from 'react-native'
import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Decimal } from 'decimal.js'
import { PaymentButton } from '../components/ui/PaymentButton'
import { DebtCard } from '../components/ui/DebtCard'
import { CustomerList } from '../features/customers/CustomerList'
import { useRTL } from '../hooks/useRTL'
import { formatCurrency } from '../i18n'
import { BarcodeScanner } from '../components/ui/BarcodeScanner'
import { saleService } from '../services/saleService'

interface CartItem {
  productId: string
  productName: string
  quantity: number
  price: number
}

// Product mock - would come from API in production
interface Product {
  id: string
  name: string
  price: number
  barcode: string
}

const MOCK_PRODUCTS: Product[] = [
  { id: 'p001', name: 'Mint Tea (Atay)', price: 5, barcode: '123456789012' },
  { id: 'p002', name: 'Harissa Paste', price: 25, barcode: '234567890123' },
  { id: 'p003', name: 'Olives', price: 15, barcode: '345678901234' },
  { id: 'p004', name: 'Spices Mix', price: 30, barcode: '456789012345' },
]

interface SaleItem {
  productId: string
  productName: string
  quantity: Decimal | number
  unitPrice: Decimal | number
  total: Decimal
}

interface SaleData {
  id: string
  tenantId: string
  cashierId: string
  customerName?: string
  items: SaleItem[]
  status: string
  total: Decimal
  createdAt: Date
}

export function OSScreen() {
  const [cart, setCart] = useState<CartItem[]>([])
  const [search, setSearch] = useState('')
  const [customers, setCustomers] = useState([])
  const [isManualInput, setIsManualInput] = useState(false)
  const [manualProduct, setManualProduct] = useState('')
  const [manualPrice, setManualPrice] = useState('')
  const [isScannerVisible, setIsScannerVisible] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const { t } = useTranslation()
  const { isRTL: rtlMode, directionStyle } = useRTL()

  useEffect(() => {
    saleService.subscribe((sale) => {
      if (sale?.items && sale.items.length > 0) {
        const items = sale.items.map(i => {
          const qtyValue = i.quantity as any
          const priceValue = i.unitPrice as any
          return {
            productId: i.productId,
            productName: i.productName,
            quantity: qtyValue.toNumber ? qtyValue.toNumber() : Number(qtyValue),
            price: priceValue.toNumber ? priceValue.toNumber() : Number(priceValue),
          }
        })
        setCart(items)
      }
    })
  }, [])

  const handleAddDebt = (customerId: string) => {
    // Open debt modal
  }

  const handlePayment = (customerId: string, amount: number) => {
    // Process payment
  }

  const handleScanItem = () => {
    setIsScannerVisible(true)
  }

  const handleBarcodeScanned = async (barcode: string) => {
    setIsScannerVisible(false)
    setIsScanning(true)

    try {
      const product = MOCK_PRODUCTS.find(p => p.barcode === barcode)

      if (!product) {
        Alert.alert(
          t('scanner.product_not_found') || 'Produit non trouvé',
          t('scanner.product_not_found_desc') || 'Ce produit n\'existe pas dans le catalogue',
          [{ text: 'OK' }]
        )
        setIsScanning(false)
        return
      }

      await saleService.addItem(
        product.id,
        product.name,
        new Decimal(product.price),
        1
      )

      Alert.alert(
        t('scanner.item_added') || 'Article ajouté',
        `${product.name} - ${formatCurrency(product.price)}`,
        [{ text: 'OK' }]
      )
    } catch (error) {
      console.error('Scan error:', error)
      Alert.alert(
        t('scanner.error') || 'Erreur',
        t('scanner.scan_error') || 'Erreur lors du scan du code-barres'
      )
    } finally {
      setIsScanning(false)
    }
  }

  const handleScannerCancel = () => {
    setIsScannerVisible(false)
  }

  const handleManualInput = () => {
    setIsManualInput(!isManualInput)
  }

  const calculateTotal = () => {
    return cart.reduce((sum, item) => sum + item.quantity * item.price, 0)
  }

  const handleConfirmSale = () => {
    if (cart.length === 0) return
    // Submit sale to backend
    console.log('Sale confirmed:', cart)
    setCart([])
  }

  const handleAddItem = (product: string, price: number) => {
    if (product && price > 0) {
      setCart([...cart, {
        productId: `manual_${Date.now()}`,
        productName: product,
        quantity: 1,
        price: price,
      }])
      setManualProduct('')
      setManualPrice('')
      setIsManualInput(false)
    }
  }

  return (
    <View style={[styles.container, directionStyle]}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('pos.title')}</Text>
        <Text style={styles.total}>{t('pos.total')}: {formatCurrency(calculateTotal())}</Text>
      </View>

      <View style={styles.controls}>
        <Pressable style={styles.scanButton} onPress={handleScanItem}>
          <Text style={styles.scanText}>{t('pos.scan_code')}</Text>
        </Pressable>

        <Pressable style={styles.inputButton} onPress={handleManualInput}>
          <Text style={styles.inputText}>
            {isManualInput ? t('pos.cancel') : t('pos.manual_input')}
          </Text>
        </Pressable>
      </View>

      {isManualInput && (
        <View style={styles.manualInput}>
          <TextInput
            style={styles.input}
            placeholder={t('pos.product')}
            value={manualProduct}
            onChangeText={setManualProduct}
            autoCorrect={false}
          />
          <TextInput
            style={styles.input}
            placeholder={t('pos.price_mad')}
            value={manualPrice}
            onChangeText={setManualPrice}
            keyboardType="numeric"
            autoCorrect={false}
          />
          <Pressable
            style={styles.addButton}
            onPress={() => {
              const price = parseFloat(manualPrice)
              if (manualProduct && !isNaN(price) && price > 0) {
                handleAddItem(manualProduct, price)
              }
            }}>
            <Text style={styles.addText}>{t('pos.add')}</Text>
          </Pressable>
        </View>
      )}

      {cart.length > 0 && (
        <View style={styles.cartPreview}>
          <Text style={styles.cartTitle}>
            {t('pos.cart')} ({cart.reduce((s, i) => s + i.quantity, 0)} {t('pos.items')})
          </Text>
          {cart.map((item) => (
            <View key={item.productId} style={styles.cartItem}>
              <Text style={styles.cartItemName}>{item.productName}</Text>
              <Text style={styles.cartItemPrice}>
                {item.quantity} x {formatCurrency(item.price)}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <PaymentButton amount={calculateTotal()} onPress={handleConfirmSale} />
      </View>

      <CustomerList
        customers={customers}
        onAddDebt={handleAddDebt}
        onPayment={handlePayment}
      />

      <Modal visible={isScannerVisible} animationType="slide" transparent={false}>
        <View style={styles.scannerContainer}>
          <BarcodeScanner
            onBarcodeScanned={handleBarcodeScanned}
            onCancel={handleScannerCancel}
          />
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAF5',
  },
  header: {
    backgroundColor: '#0F7661',
    padding: 16,
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  total: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 8,
  },
  controls: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  scanButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#0F7661',
    borderRadius: 8,
    paddingVertical: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanText: {
    fontSize: 16,
    color: '#0F7661',
    fontWeight: '600',
  },
  inputButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#0F7661',
    borderRadius: 8,
    paddingVertical: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputText: {
    fontSize: 16,
    color: '#0F7661',
    fontWeight: '600',
  },
  manualInput: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    gap: 12,
    marginHorizontal: 16,
    marginTop: 16,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E0D8',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 48,
  },
  addButton: {
    backgroundColor: '#0F7661',
    borderRadius: 8,
    paddingVertical: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  cartPreview: {
    padding: 16,
    backgroundColor: '#FFFFFF',
  },
  cartTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'left',
  },
  cartItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E0D8',
  },
  cartItemName: {
    fontSize: 14,
    color: '#1F2937',
    flex: 1,
  },
  cartItemPrice: {
    fontSize: 14,
    color: '#6B7280',
  },
  actions: {
    padding: 16,
    backgroundColor: '#FFFFFF',
  },
  scannerContainer: {
    flex: 1,
  },
})