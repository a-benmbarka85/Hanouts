/**
 * Hanout POS - App Entry Point
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { I18nextProvider } from 'react-i18next'
import { i18n, setupRTL } from './i18n'
import { View, Text, StyleSheet } from 'react-native'

export default function App() {
  // Initialize RTL support on mount
  setupRTL(i18n.language || 'es')

  return (
    <I18nextProvider i18n={i18n}>
      <View style={styles.container}>
        <Text style={styles.title}>Hanout POS</Text>
        <Text style={styles.text}>POS y Gestión de Créditos</Text>
      </View>
    </I18nextProvider>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  text: {
    fontSize: 16,
    color: '#6B7280',
  },
})