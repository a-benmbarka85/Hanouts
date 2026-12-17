/**
 * i18n Index - React Native Hanout POS
 * Initializes i18next with RTL support
 */

import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { I18nManager } from 'react-native'

// Import translations
import ar from './ar.json'
import fr from './fr.json'
import es from './es.json'

// Language direction support
const languageDirection: Record<string, 'ltr' | 'rtl'> = {
  ar: 'rtl',
  fr: 'ltr',
  es: 'ltr',
  en: 'ltr',
}

i18n
  .use(initReactI18next)
  .init({
    resources: {
      ar: { translation: ar },
      fr: { translation: fr },
      es: { translation: es },
      en: { translation: es },
    },
    lng: 'es',
    fallbackLng: 'es',
    interpolation: {
      escapeValue: false,
    },
  })

// Handle RTL direction changes - must be called during app initialization
export function setupRTL(language: string): void {
  const shouldBeRTL = languageDirection[language] === 'rtl'
  if (I18nManager.isRTL !== shouldBeRTL) {
    I18nManager.forceRTL(shouldBeRTL)
    // For production, you would reload the app here
  }
}

export { i18n }

interface LanguageConfig {
  direction: 'ltr' | 'rtl'
  locale: string
}

export function getLanguageConfig(): LanguageConfig {
  const currentLanguage = i18n.language || 'es'
  return {
    direction: languageDirection[currentLanguage] || 'ltr',
    locale: currentLanguage,
  }
}

export function toggleRTL(enabled: boolean): void {
  if (enabled) {
    i18n.changeLanguage('ar')
  } else {
    i18n.changeLanguage('es')
  }
}

// Check if current language is RTL
export function isRTL(): boolean {
  const currentLanguage = i18n.language
  return languageDirection[currentLanguage] === 'rtl'
}

export function formatDate(date: Date): string {
  const language = i18n.language
  const locale = language === 'ar' ? 'ar-MA' :
                 language === 'fr' ? 'fr-MA' :
                 'es-MA'

  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatTime(date: Date = new Date()): string {
  const language = i18n.language
  const locale = language === 'ar' ? 'ar-MA' :
                 language === 'fr' ? 'fr-MA' :
                 'es-MA'

  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatCurrency(amount: number): string {
  const language = i18n.language
  const locale = language === 'ar' ? 'ar-MA' :
                 language === 'fr' ? 'fr-MA' :
                 'es-MA'

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'MAD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)
}