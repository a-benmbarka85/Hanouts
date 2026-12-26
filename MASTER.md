# MASTER - Sistema de Diseño | Hanout POS & Créditos

## Sistema POS Marruecos (React Native + Expo + NativeWind)

---

## 1. Paleta de Colores (Brand-Neutral + Adaptaciones Marroqui)

### Primarios
| Variable | Light | Dark | Uso |
|----------|-------|------|-----|
| `--color-primary` | `#0F7661` | `#5EEAD4` | Botones de acción principal (pagos, abonos) |
| `--color-secondary` | `#B47A50` | `#FBBF24` | Alertas, recordatorios, importe pendiente |
| `--color-success` | `#16A34A` | `#22C55E` | Confirmaciones, pagos completados |
| `--color-danger` | `#DC2626` | `#EF4444` | Errores, deudas vencidas |
| `--color-warning` | `#F59E0B` | `#FBBF24` | Créditos con alerta, recordatorios |

### Neutros
| Variable | Light | Dark | Uso |
|----------|-------|------|-----|
| `--color-bg` | `#FAFAF5` | `#111827` | Fondo principal |
| `--color-bg-card` | `#FFFFFF` | `#1F2937` | Tarjetas, fondos de pantalla |
| `--color-border` | `#E5E0D8` | `#374151` | Bordes, separadores |
| `--color-text` | `#1F2937` | `#F9FAFB` | Texto principal |
| `--color-text-muted` | `#6B7280` | `#9CA3AF` | Texto secundario, labels |
| `--color-accent` | `#8B4513` | `#FDBA30` | Acento quirúrgico (detalles UI) |

### Contrastes Altos (Luz de tienda)
```css
/* Para pantallas con mucha luz */
--color-high-contrast-bg: #000000;
--color-high-contrast-text: #FFFFFF;
--color-high-contrast-success: #FFFFFF;
--color-high-contrast-danger: #FFFFFF;
```

---

## 2. Tipografía & Dinámica de Precios (MAD)

### Fuentes
- **Heading**: `Inter` (títulos, nombres de productos)
- **Body**: `Inter` (texto cotidiano)
- **Tabular**: `Inter` (precios en Dirhams) - sistema de números tabular

### Sistema de Precios Dirhams (MAD)
```
Precio base: 499 MAD → tabular-nums
Formato: 499 MAD
Sin decimales para precios enteros
Con decimales: 499,50 MAD (separador francés Marruecos)
```

### Tamaños
| Token | Tamaño | Uso |
|-------|--------|-----|
| `text-xs` | 12px | Labels, badges |
| `text-sm` | 14px | Body secundario |
| `text-base` | 16px | Texto principal |
| `text-lg` | 18px | Headings |
| `text-xl` | 20px | Títulos de sección |
| `text-2xl` | 24px | Header principal |
| `text-3xl` | 32px | Hero, dashboard |

### Tabular Números de Precio
```css
.price {
  @apply font-mono tabular-nums;
}
```

---

## 3. Layout & Responsividad

### Grid de Referencia (Mobile-first)
- **Base**: 375px (iPhone SE/12 mini portrait)
- **Tablet**: 768px (iPad portrait)
- **Desktop**: 1024px+ (iPad landscape)

### Spacing (8px Grid System)
| Token | px | Uso |
|-------|-----|-----|
| `gap-0` / `p-0` | 0 | Edge-to-edge |
| `gap-1` / `p-1` | 4px | Micro-gaps |
| `gap-2` / `p-2` | 8px | Compact elements |
| `gap-3` / `p-3` | 12px | Element padding |
| `gap-4` / `p-4` | 16px | Standard spacing |
| `gap-5` / `p-5` | 20px | Section breathing |
| `gap-6` / `p-6` | 24px | Component padding |
| `gap-8` / `p-8` | 32px | Major sections |

---

## 4. Componentes UI

### Botones (Táctiles ≥48px)

#### Primary Action (Pagos/Abonos)
```
min-height: 48px
padding: 16px 24px
border-radius: 8px
background: var(--color-success)
color: var(--color-bg)
font-weight: 600
```

#### Warning/Danger (Deuda)
```
min-height: 48px
padding: 16px 24px
border-radius: 8px
background: var(--color-danger)
color: var(--color-bg-card)
border: 2px solid var(--color-secondary)
```

#### Secondary (Cancelar/Volver)
```
min-height: 48px
padding: 16px 24px
border-radius: 8px
background: var(--color-bg)
border: 2px solid var(--color-border)
color: var(--color-text)
```

### Tarjetas de Crédito/Fiado

#### Estado Activo (Sin vencer)
```
background: var(--color-bg-card)
border: 1px solid var(--color-border)
border-left: 4px solid var(--color-success)
```

#### Estado Pendiente (Por pagar)
```
background: var(--color-bg-card)
border: 1px solid var(--color-border)
border-left: 4px solid var(--color-warning)
```

#### Estado Vencido
```
background: var(--color-danger-light)
border: 2px solid var(--color-danger)
shadow: 0 0 0 1px var(--color-danger)
```

### Listas de productos

| Elemento | Height | Touch Target |
|----------|--------|--------------|
| Row item | 64px | 48px (con padding) |
| Checkbox | 24px | 48px (touch area) |
| Badge | ≥32px height | 48px (touch area) |

---

## 5. Idiomas y I18n (RTL + LTR)

### Configuración RTL/LTR

```typescript
// i18n.ts
const resources = {
  ar: {
    translation: {
      currency: "MAD",
      dateFormat: "dd/MM/yyyy",
      direction: "rtl",
    }
  },
  fr: {
    translation: {
      currency: "MAD",
      dateFormat: "dd/MM/yyyy",
      direction: "ltr",
    }
  },
  es: {
    translation: {
      currency: "MAD",
      dateFormat: "dd/MM/yyyy",
      direction: "ltr",
    }
  }
}
```

### NativeWind RTL Support
```bash
# Install
npm install react-native-localize
npm install @stableton/react-native-rtl-layout
```

### Dirección del Texto por Idioma
| Idioma | Direction | Numeral System |
|--------|-----------|----------------|
| Arabic (ar) | rtl | Eastern Arabic (١٢٣) |
| French (fr) | ltr | Western Arabic (123) |
| Spanish (es) | ltr | Western Arabic (123) |

---

## 6. Estados UI (Optimistic UI)

### Estado de Pago
```
✓ Success: Verde (#16A34A) → Icono ✓ → Toast "Pago registrado"
⚠ Warning: Ámbar (#F59E0B) → Icono ⚠ → Snackbar "Verificar pago"
✗ Error: Rojo (#DC2626) → Icono ✗ → Modal "Error al procesar"
```

### Transiciones
- **Loading**: Spinner azul o skeleton de 8px grid
- **Empty**: Estado vacío con icono y mensaje amable
- **Offline**: Indicador rojo con mensaje "Sin conexión a internet"

---

## 7. Accesibilidad y WCAG 2.2 AA

### Contraste Mínimo
- Texto normal: 4.5:1
- Texto grande: 3:1
- UI controls: 3:1

### Navegación por Teclado
- `Esc`: Cerrar modales/menus
- `Enter`: Confirmar acciones
- Flechas: Navegar listas

### Tamaños Táctiles
- Mínimo: 48px × 48px (Android/iOS guidelines)
- Máximo en móviles: 56px para botones primarios (one-hand usability)

---

## 8. Componentes Críticos

### Dashboard Hanout
- Header: 56px height, logo izquierda, menú derecha
- Stats row: Cards 156px height, tabular-nums MAD
- Lista clientes: 64px rows, avatar + nombre + deuda badge

### Pantalla de Crédito
- HeaderCliente: 64px, foto perfil circular (40px)
- TotalCredito: Texto grande 24px, tabular MAD
- ListaDePagos: Item 80px height, estado con color codificado
- BotónPagar: Sticky footer 56px, full width

### Registro de Pago
- Input monto: Numeric keyboard, prefiere tabular
- BotónConfirmar: Success green, disabled gris
- Timestamp: Formato 24h, zona Marruecos (GMT+0)

---

## 9. Tokens de Sistema (NativeWind)

### colors.ts
```typescript
export const colors = {
  primary: '#0F7661',
  secondary: '#B47A50',
  success: '#16A34A',
  danger: '#DC2626',
  warning: '#F59E0B',
  bg: '#FAFAF5',
  bgCard: '#FFFFFF',
  border: '#E5E0D8',
  text: '#1F2937',
  textMuted: '#6B7280',
  accent: '#8B4513',
  // Dark variants...
}
```

### spacing.ts
```typescript
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
}
```

---

## 10. Guía Rápida de Implementación

### Estructura de Archivos
```
/src/
├── components/          # Componentes UI reutilizables
│   ├── ui/             # Botones, inputs, cards
│   ├── layout/         # Header, footer, nav
│   └── products/       # Views específicas Hanout
├── i18n/               # Traducciones y configuración
├── hooks/              # Custom hooks (usePayments, etc.)
├── stores/             # Zustand/state management
├── utils/              # Formatters (MAD, dates, etc.)
└── assets/             # Icons, images
```

### Uso de Tailwind con NativeWind
```tsx
import { Text, View, Pressable } from 'react-native'

export function PaymentButton({ amount }: { amount: number }) {
  return (
    <Pressable
      className="bg-success text-bg font-semibold text-lg
                 py-4 px-6 rounded-lg min-h-[48px]
                 items-center justify-center"
    >
      <Text className="font-mono tabular-nums text-2xl">
        {amount} MAD
      </Text>
    </Pressable>
  )
}
```

---

## 11. Consideraciones Técnicas Marroquí

### Formato de Precios
- Separador decimal: `,` (coma francesa - estándar Marruecos)
- Separador de miles: `.` (punto) o espacio
- Moneda: MAD (Dirhams Marroquíes) - siempre en Mayúsculas

### Fecha/Hora
- Formato: `dd/MM/yyyy HH:mm`
- Zona: Europe/Rabat (GMT+0/WET, DST opcional)
- Semana: lunes a domingo (estándar internacional)

### Regulaciones
- Impresión de tickets con QR para devoluciones
- Número de ticket: 6 dígitos + prefijo tienda
- Límite de crédito por cliente: a definir según política

---

## 12. Componentes UI Detallados

### Lista de Clientes
```
altura: 64px
padding: 16px
border-bottom: 1px solid #E5E0D8
 Estado:
   - Activo: verde
   - Moroso: rojo
   - Con crédito: ámbar
campo: nombre + teléfono
badge: deuda en MAD tabular
```

### Modal de Crédito
```
header: 56px (título + close)
content: flexible
footer: 56px (acciones)
dimensiones: máximo 90% ancho pantalla
```

### Registro Individual
```
row height: 80px
left: checkbox 24px
center: descripción
right: monto tabular MAD
status: color codificado (verde/rojo/ámbar)
```

---

## Referencias

- [WCAG 2.2 AA Guidelines](https://www.w3.org/TR/WCAG22/)
- [Material Design 3 Typography](https://m3.material.io/styles typography)
- [React Native RTL Layout](https://github.com/blankjnl/react-native-localize)
- [NativeWind Documentation](https://nativewind.dev/)
- [Moroccan Date Format Standards](https://www.timeanddate.com)

---

*Mantener consistencia visual y táctil en todos los componentes. Priorizar legibilidad bajo luz de tienda y usabilidad con una mano.*