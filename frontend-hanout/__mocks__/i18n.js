/**
 * Mock for src/i18n module
 */

const esTranslations = {
  payment: { pay: 'PAGAR', change: 'Cambio', cash: 'Efectivo', card: 'Tarjeta', mobile: 'Móvil', confirm: 'Confirmar' },
  status: { active: 'Activo', pending: 'Pendiente', overdue: 'Vencido' },
  customers: { current_debt: 'Deuda Actual', available_credit: 'Crédito Disponible' },
  phone: 'Teléfono',
  pos: { scan_code: 'Escanear', total: 'Total', cart: 'Carrito', scan: 'Escaner', manual_input: 'Entrada manual', cancel: 'Cancelar', product: 'Producto', price_mad: 'Precio (MAD)', add: 'Añadir', items: 'artículos' },
  scanner: { loading: 'Cargando...', permission_denied: 'Permiso denegado', cancel: 'Cancelar', product_not_found: 'Producto no encontrado', product_not_found_desc: 'Este producto no existe en el catálogo', scan_error: 'Error al escanear', item_added: 'Artículo añadido', error: 'Error' },
  validation: { required_fields: 'Campos requeridos' },
  cart: { empty: 'Carrito vacío', total: 'Total', quantity: 'Cant', remove: 'Eliminar', add_item: 'Agregar artículo' },
  actions: { cancel: 'Cancelar', search: 'Buscar', save: 'Guardar', done: 'Completado', add: 'Añadir' },
  login: { title: 'Iniciar Sesión', email: 'Correo Electrónico', password: 'Contraseña' },
  search: { no_results: 'Sin resultados', result_one: 'resultado', result_many: 'resultados', add_product: 'Añadir producto' },
  pos: { title: 'POS Hanout' },
}

function translate(key) {
  const keys = key.split('.')
  let value = esTranslations
  for (const k of keys) {
    if (typeof value !== 'object' || value === null) return key
    value = value[k]
  }
  return typeof value === 'string' ? value : key
}

const formatCurrency = (amount) => amount.toString()
const formatDate = (date) => date.toISOString()
const formatTime = (date) => date.toISOString()

const i18n = {
  language: 'es',
  t: translate,
}

const setupRTL = jest.fn()
const isRTL = jest.fn(() => false)
const getLanguageConfig = jest.fn(() => ({ direction: 'ltr', locale: 'es' }))
const toggleRTL = jest.fn()

module.exports = {
  formatCurrency,
  formatDate,
  formatTime,
  i18n,
  setupRTL,
  isRTL,
  getLanguageConfig,
  toggleRTL,
  default: {
    language: 'es',
    t: translate,
  },
}