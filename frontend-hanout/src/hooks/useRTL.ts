/**
 * RTL Hook - Hanout POS UI
 * Detects RTL languages and provides direction-aware styles
 */

import { useMemo } from 'react'
import { I18nManager, StyleSheet, ViewStyle, TextStyle, StyleSheet as RNStyleSheet } from 'react-native'
import { useTranslation } from 'react-i18next'

// Language direction support
const languageDirection: Record<string, 'ltr' | 'rtl'> = {
  ar: 'rtl',
  fr: 'ltr',
  es: 'ltr',
  en: 'ltr',
}

export function useRTL() {
  const { i18n } = useTranslation()

  const isRTL = useMemo(() => {
    return languageDirection[i18n.language] === 'rtl'
  }, [i18n.language])

  const directionStyle: ViewStyle = useMemo(() => ({
    direction: isRTL ? 'rtl' : 'ltr',
  }), [isRTL])

  const textAlignRight = useMemo(() => ({
    textAlign: isRTL ? 'right' : 'left',
  }), [isRTL])

  const justifyContentEnd = useMemo(() => ({
    justifyContent: isRTL ? 'flex-end' : 'space-between',
  }), [isRTL])

  const alignItemsEnd = useMemo(() => ({
    alignItems: isRTL ? 'flex-end' : 'flex-start',
  }), [isRTL])

  return {
    isRTL,
    directionStyle,
    textAlignRight,
    justifyContentEnd,
    alignItemsEnd,
  }
}

/**
 * Creates RTL-aware styles
 */
export function createRTLStyles<T extends StyleSheet.NamedStyles<T>>(styles: T): T {
  // Styles are already direction-aware at runtime via I18nManager
  return styles
}