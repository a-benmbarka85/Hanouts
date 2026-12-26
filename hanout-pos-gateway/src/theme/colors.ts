/**
 * Design Tokens - Hanout POS Gateway
 * Paleta de colores base para POS Marroquí (RTL/LTR)
 * WCAG 2.2 AA Compliant
 */

export const colors = {
  // Primarios - POS Marroquí
  primary: '#0F7661',      // Teal principal (acción/pagos)
  secondary: '#B47A50',    // Marrón/ámbar (alertas, recordatorios)

  // Estados de transacción
  success: '#16A34A',      // Verde (pagos completados)
  warning: '#F59E0B',      // Ámbar (créditos con alerta)
  error: '#DC2626',        // Rojo (deudas vencidas, errores)

  // Background & textos
  background: '#FAFAF5',   // Fondo principal
  bgCard: '#FFFFFF',       // Fondo de tarjetas
  border: '#E5E0D8',       // Bordes y separadores
  text: '#1F2937',         // Texto principal
  textMuted: '#6B7280',    // Texto secundario, labels

  // Acento quirúrgico
  accent: '#8B4513',       // Detalles de UI

  // Variantes para botones secundarios/cancelar
  buttonText: '#FFFFFF',
} as const

export type ColorKey = keyof typeof colors