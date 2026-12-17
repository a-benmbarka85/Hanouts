/**
 * i18n Service - React Native Hanout POS
 * Re-exports from i18n module for backwards compatibility
 */

export {
  i18n,
  setupRTL,
  isRTL,
  getLanguageConfig,
  toggleRTL,
  formatDate,
  formatTime,
  formatCurrency,
} from '../i18n'

// Legacy export for backwards compatibility
export { i18n as default } from '../i18n'