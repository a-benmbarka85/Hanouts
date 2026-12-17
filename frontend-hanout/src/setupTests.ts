/**
 * Test Setup - Hanout POS Frontend
 * Jest/React Native testing configuration
 */

import '@testing-library/jest-native'

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)

// Mock i18next for tests - returns translated values from es.json
const esTranslations: Record<string, unknown> = {
  payment: { pay: 'PAGAR', change: 'Cambio', cash: 'Efectivo', card: 'Tarjeta', mobile: 'Móvil', confirm: 'Confirmar' },
  status: { active: 'Activo', pending: 'Pendiente', overdue: 'Vencido' },
  customers: { current_debt: 'Deuda Actual', available_credit: 'Crédito Disponible' },
  phone: 'Teléfono',
  pos: { scan_code: 'Escanear', total: 'Total', cart: 'Carrito' },
  scanner: { loading: 'Cargando...', permission_denied: 'Permiso denegado', cancel: 'Cancelar', product_not_found: 'Producto no encontrado' },
  validation: { required_fields: 'Campos requeridos' },
  cart: { empty: 'Carrito vacío', total: 'Total', quantity: 'Cant', remove: 'Eliminar', add_item: 'Agregar artículo' },
  actions: { cancel: 'Cancelar', search: 'Buscar', save: 'Guardar', done: 'Completado', add: 'Añadir' },
  login: { title: 'Iniciar Sesión', email: 'Correo Electrónico', password: 'Contraseña' },
}

function translate(key: string): string {
  const keys = key.split('.')
  let value: unknown = esTranslations
  for (const k of keys) {
    if (typeof value !== 'object' || value === null) return key
    value = (value as Record<string, unknown>)[k]
  }
  return typeof value === 'string' ? value : key
}

jest.mock('i18next', () => ({
  use: jest.fn(() => ({
    init: jest.fn(() => Promise.resolve()),
  })),
  init: jest.fn(() => Promise.resolve()),
  language: 'es',
  changeLanguage: jest.fn(() => Promise.resolve()),
  t: (key: string) => translate(key),
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => translate(key),
    i18n: {
      changeLanguage: jest.fn(),
      language: 'es',
      t: (key: string) => translate(key),
    },
  }),
  initReactI18next: {
    type: '3rdParty',
    init: jest.fn(),
  },
  createInstance: () => ({
    use: () => ({
      init: () => Promise.resolve(),
    }),
    t: (key: string) => translate(key),
  }),
  I18nextProvider: ({ children }: { children: React.ReactNode }) => children,
}))


// Mock expo-camera
jest.mock('expo-camera', () => ({
  Camera: {
    requestCameraPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
    Constants: {
      BarCodeType: {
        upc: 'upc',
        upc_e: 'upc_e',
        ean8: 'ean8',
        ean13: 'ean13',
        code39: 'code39',
        code93: 'code93',
        code128: 'code128',
        pdf417: 'pdf417',
        qr: 'qr',
        aztec: 'aztec',
      },
    },
    useCameraPermissions: jest.fn(() => [{ status: 'granted', granted: true }, jest.fn()]),
  },
}))

// Mock expo-localize
jest.mock('expo-localize', () => ({
  locale: 'es-ES',
  locales: ['es-ES'],
  getLocales: () => [{ languageTag: 'es-ES', isRTL: false }],
}))

// Mock react-native specific modules
jest.mock('react-native/Libraries/Animated/NativeAnimatedHelper', () => ({}))

// Suppress console warnings in tests
jest.spyOn(console, 'warn').mockImplementation(() => {})
jest.spyOn(console, 'error').mockImplementation(() => {})

// Cleanup after all tests to prevent timer leaks
afterAll(() => {
  jest.useRealTimers()
})