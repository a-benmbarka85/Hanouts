# ERRORES_EVITAR.md - Registro Histórico de Bugs y Anti-Patrones

## Formato del Registro
- `[Contexto/Servicio]` Problema -> Causa raíz -> Regla preventiva

---

## Registros de Errores

### Errores Previos Documentados

- `[Auth Service]` Hardcode de claves JWT -> Hardcodeo en código fuente -> Zero Hardcoding: Toda clave secreta va en `.env`
- `[Sales Service]` Race condition en carrito -> Sin bloqueo de concurrencia -> Usar SELECT FOR UPDATE antes de modificar estado de venta
- `[Customers Service]` IDOR en saldos -> Sin verificación de ownership -> tenant_id = authenticated_user_id en todas las queries
- `[POS Gateway]` Timeout de 30s sin configurar -> Timeout por defecto del framework -> Definir timeout explícito por endpoint (máx. 5s para reads, 15s para writes)
- `[Frontend]` XSS en nombres de clientes -> Sin sanitización de entrada -> Usar Zod schema validation + CSP nonce en WebView

---

## Anti-Patrones Comunes

### Hardcoding Prohibido
- NUNCA: URLs de API, puertos, números mágicos en código
- SIEMPRE: Variables de entorno o archivos de configuración

### Validación en Frontera
- Backend: Usar Pydantic v2 con `@field_validator`
- Frontend: Usar Zod schema validation antes de enviar a API

### Criptografía
- Prohibido: MD5, SHA1, Math.random()
- Permitido: Argon2id, ChaCha20-Poly1305, HMAC-SHA256, CSPRNG nativo

### Transacciones Financieras
- TODAS las operaciones monetarias requieren transacción ACID
- Cero pérdida de centavos: validar saldo antes y después de transacción
- Caja cerrada = 100% transacciones sincronizadas

---

## Lecciones Aprendidas Recientes

- `[Auth Service - di.py]` Duplicación de providers entre main.py y di.py -> Código fuente no debe definir providers en múltiples lugares -> Centralizar providers en di.py y usar @lru_cache para configs

- `[Auth Service - main.py]` Hardcodeo de secret_key default "dev-secret-key-change-in-production" -> Configuración sensible nunca debe tener defaults inseguros -> Usar fail-fast con ConfigError si variable no está definida

- `[Auth Service - di.py]` Secret key con valor "default-secret-key-change-me" -> Lista de secretos inseguros conocidos debe ser bloqueada -> Agregar _INSECURE_SECRETS y validar longitud >= 32 chars

---

## Anti-Patrones Comunes