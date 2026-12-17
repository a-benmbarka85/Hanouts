/**
 * Test Setup - Hanout POS Frontend
 * Jest/React Native testing configuration
 */

import '@testing-library/jest-native'

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)

// Mock i18next for tests
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: {
      changeLanguage: jest.fn(),
      language: 'es',
    },
  }),
  createInstance: () => ({
    use: () => ({
      init: () => ({}),
    }),
  }),
  I18nextProvider: ({ children }: { children: React.ReactNode }) => children,
}))

// Mock expo-localize - handle case where it's not installed
try {
  jest.mock('expo-localize', () => ({
    locale: 'es-ES',
    locales: ['es-ES'],
  }))
} catch {
  // expo-localize mock not needed if module doesn't exist
}