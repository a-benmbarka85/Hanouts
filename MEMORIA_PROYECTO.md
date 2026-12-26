# MEMORIA_PROYECTO.md - Hanout POS System

## Decisiones Arquitectónicas Vivas

### Estado de Sincronización entre Servicios
- **Auth Service**: Base de autenticación JWT/PIN/biometría, estado sincronizado
- **Customers Service**: CQRS implementado, eventos de crédito/deuda emitidos
- **Sales Service**: Transacciones ACID, sincronización pendiente con gateway
- **Inventory Service**: Gestión de stock, awaitingsync con sales
- **POS Gateway**: API Gateway con rate limiting, sincronización en desarrollo

---

## Registro de Decisiones Clave

### ADR-001: Hexagonal Architecture Selection
- **Estado**: ACEPTADO
- **Fecha**: 2026-12-17
- **Decisión**: Adoptar arquitectura hexagonal (Ports & Adapters) para todos los microservicios
- **Consecuencias**:
  - Domain layer libre de frameworks
  - Facilita testing con mocks
  - Permite cambio de bases de datos sin impactar dominio
- **Siguiente revisión**: Sprint 7

---

## Estado Actual de Implementación

### Componentes Completados
- [x] Arquitectura base propuesta (Hexagonal DDD)
- [x] Threat Model OWASP ASVS L3
- [x] Rate Limiting para PIN brute force
- [x] JWT con JTI y expiración
- [x] Idioms de transacción ACID en sales

### Componentes en Progreso
- [ ] Sincronización offline-first para ventas
- [ ] Event sourcing para customers
- [ ] mTLS entre microservicios

### Próximos Pasos
1. Implementar Memoria Persistente MCP
2. Configurar Claude Squad para paralelismo
3. Crear orquestador LangGraph para aprendizaje continuo

---

## Decisiones Recientes

### DR-002: Fail-Fast Configuration Loading
- **Estado**: IMPLEMENTADO
- **Fecha**: 2026-12-25
- **Decisión**: Centralizar providers en `di.py` con `ConfigError` fail-fast
- **Cambios**:
  - Eliminadas definiciones duplicadas de `get_user_repo`, `get_jwt_service`, `get_rate_limiter` de `main.py`
  - Agregado `get_settings()` con validación de variables de entorno requeridas
  - Agregada verificación de secret_key inseguro (`_INSECURE_SECRETS`)
  - CORS restringido a dominios específicos en `main.py`

### DR-003: Centralización de Providers
- **Estado**: IMPLEMENTADO
- **Fecha**: 2026-12-25
- **Decisión**: Todos los providers exclusivamente en `di.py`
- **Archivos**: `hanout-auth-service/src/hanout_auth/main.py`, `hanout_auth/di.py`

---

## Referencias de API Modificadas
- `GET /auth/login`: Rate limiting ahora falla con 5xx si Redis no disponible
- `GET /auth/pin`: Validación de secret_key en arranque
- `GET /auth/biometric`: Depende de providers centralizados

---

## Esquemas Prisma Alterados
*(Actualizar automáticamente por el orquestador)*