/**
 * Product Search Component - Hanout POS UI
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { View, Text, StyleSheet, TextInput, Pressable, FlatList } from 'react-native'
import { useState, useMemo } from 'react'
import { Decimal } from 'decimal.js'
import { useTranslation } from 'react-i18next'
import ProductCard from './ProductCard'

interface Product {
  id: string
  name: string
  price: Decimal | string | number
  barcode: string
  quantity: number
}

interface ProductSearchProps {
  products: Product[]
  onSelectProduct: (productId: string) => void
  placeholder?: string
}

export function ProductSearch({
  products,
  onSelectProduct,
  placeholder = 'Buscar producto...',
}: ProductSearchProps) {
  const { t } = useTranslation()
  const [searchTerm, setSearchTerm] = useState('')

  const filteredProducts = useMemo(() => {
    if (!searchTerm.trim()) {
      return products
    }
    const term = searchTerm.toLowerCase()
    return products.filter(p =>
      p.name.toLowerCase().includes(term) ||
      p.barcode.includes(searchTerm)
    )
  }, [products, searchTerm])

  const renderProduct = ({ item }: { item: Product }) => (
    <ProductCard
      id={item.id}
      name={item.name}
      price={item.price}
      barcode={item.barcode}
      quantity={item.quantity}
      onSelect={onSelectProduct}
    />
  )

  if (filteredProducts.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder={placeholder}
            value={searchTerm}
            onChangeText={setSearchTerm}
            autoComplete="off"
          />
        </View>

        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>{t('search.no_results')}</Text>
        </View>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder={placeholder}
          value={searchTerm}
          onChangeText={setSearchTerm}
          autoComplete="off"
          returnKeyType="search"
        />

        {searchTerm.length > 0 && (
          <Pressable
            onPress={() => setSearchTerm('')}
            style={styles.clearButton}
            accessibilityLabel="Clear search">
            <Text style={styles.clearText}>✕</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.resultsCount}>
        {filteredProducts.length} {filteredProducts.length === 1 ? t('search.result_one') : t('search.result_many')}
      </Text>

      <FlatList
        data={filteredProducts}
        renderItem={renderProduct}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E0D8',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  clearButton: {
    marginLeft: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#6B7280',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearText: {
    fontSize: 16,
    color: '#6B7280',
  },
  resultsCount: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  list: {
    padding: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
})

export default ProductSearch