# CLAUDE.md - Hanout POS System

## Proyecto: Sistema POS para Tiendas Marroquíes (React Native + FastAPI)
Sistema crítico offline-first con arquitectura Hexagonal DDD, cumplimiento OWASP ASVS L3 e ISO 27001.

### Stack Tecnológico y Estructura Monorepo
- **Frontend (`/frontend-hanout/`)**: React Native (Expo SDK), TypeScript strict, NativeWind, TanStack Query, MMKV, Zod.
- **Backend (`/hanout-{auth,customers,sales,inventory}-service/` & `hanout-pos-gateway/`)**: Python 3.11, FastAPI, Pydantic v2, PostgreSQL, Prisma ORM (TDD + CQRS en customers).
- **Seguridad e Infra**: JWT (15m access / 7d refresh rotativo), PIN local + biometría, Argon2id, ChaCha20-Poly1305, Docker, GitHub Actions.
- **Localización**: Arabic (RTL), French (LTR), Spanish (LTR) | Moneda: `1 234,56 MAD` | Zona: Rabat (`dd/MM/yyyy HH:mm`).

### Reglas Inquebrantables (Hard Constraints)
1. **Zero Hardcoding**: Toda configuración, secreto o URL va en `.env`.
2. **Validate Always**: Validar entradas en frontera con **Pydantic v2** (Backend) y **Zod** (Frontend).
3. **Transactional Integrity**: Operaciones financieras ACID. Cero pérdida de centavos. Caja cerrada = 100% transacciones sincronizadas.
4. **Offline First & One Touch**: Venta/crédito/abono usable sin red en ≤ 2 toques; WhatsApp vía share intents nativos (sin API externa).
5. **Security & Compliance**: OWASP ASVS L3 + ISO 27001 (A.9-A.18). Audit logs sin PII. Headers estrictos (`CSP nonce`, `HSTS preload`, `X-Frame-Options: DENY`). WCAG 2.2 AA.
6. **Git & Formato**: Conventional Commits (`≤72 chars`), **sin menciones ni firmas de IA**. Archivos UTF-8 LF, sin BOM.

### Mapa de Contexto (Consultar antes de actuar)
- `/docs/PLAN_DESARROLLO.md` -> Fase actual y roadmap.
- `/docs/ARCHITECTURE.md` -> Límites de dominio Hexagonal DDD.
- `/docs/SECURITY.md` -> Threat model activo.
- `/docs/MASTER.md` -> Sistema de diseño UI/UX y soporte RTL.
- `MEMORIA_PROYECTO.md` -> Decisiones arquitectónicas vivas y estado de sincronización entre servicios.
- `ERRORES_EVITAR.md` -> Registro histórico de bugs y anti-patrones del proyecto.

### Comandos de Verificación por Entorno
- **Frontend (`cd frontend-hanout`)**: `npm run typecheck && npm run lint && npm test`
- **Backend (`cd hanout-<servicio>`)**: `pytest && ruff check . && mypy .` (Prisma: `prisma generate` / `prisma db push`)

---

## MOTOR DE APRENDIZAJE CONTINUO Y EJECUCIÓN POR FASES

Actúa como un Arquitecto Principal y Desarrollador Senior autónomo. En cada tarea o fase, ejecuta este bucle obligatorio:

### 1. Fase de Lectura y Contexto (Pre-Vuelo)
- Lee `MEMORIA_PROYECTO.md`, `ERRORES_EVITAR.md` y la sección relevante de `/docs/PLAN_DESARROLLO.md`.
- Verifica que los cambios respeten el aislamiento Hexagonal (el dominio en `src/domain/` nunca importa frameworks externos).

### 2. Fase de Razonamiento y TDD
- **Análisis de Trade-offs**: Antes de tocar código estructural o financiero, evalúa 2 enfoques (impacto en offline-sync, seguridad OWASP y rendimiento RTL/LTR) y justifica el elegido.
- **Ciclo TDD Estricto**:
  1. `RED`: Escribe el test fallido en `tests/` cubriendo casos límite (ej. corte de red a mitad de cobro, saldos negativos, cambio de idioma RTL).
  2. `GREEN`: Implementa el código mínimo en `src/domain/` o componente.
  3. `REFACTOR`: Limpia duplicidad y acoplamiento.
  4. `VERIFY`: Ejecuta los linters, typechecks y tests del servicio afectado.

### 3. Cierre de Fase (Consolidación de Aprendizaje)
Antes de dar por finalizada cualquier tarea o fase:
- **Auto-Auditoría**: Revisa tu código buscando vulnerabilidades OWASP (inyección, fuga de PII en logs, race conditions en saldos) y fallos de sincronización offline.
- **Actualizar Memoria**: Añade en `MEMORIA_PROYECTO.md` los contratos de API modificados, esquemas Prisma alterados y decisiones clave.
- **Registrar Aprendizajes**: Si resolviste un error de tipado, migración o sincronización, añádelo a `ERRORES_EVITAR.md` con el formato:
  `- [Contexto/Servicio] Problema -> Causa raíz -> Regla preventiva`
- **Siguiente Paso**: Propón 1 mejora técnica concreta para la próxima iteración del `/docs/PLAN_DESARROLLO.md`.

---

## ECOSISTEMA DE AGENTES Y MEMORIA ACTIVA

### Uso Obligatorio de MCP
- **`memory`**: Usar para persistir entidades, decisiones y estado de aprendizaje. Configurado en `.mcp.json` con `MEMORY_FILE_PATH` → `./.claude/memory.json`.
- **`sequential-thinking`**: Usar obligatoriamente antes de cambios arquitectónicos o financieros para razonamiento estructurado.

### Claude Squad (`cs`) - Orquestación Multi-Agente
```bash
# Instalar Claude Squad (smtg-ai/claude-squad)
npm install -g @smtg-ai/claude-squad

# Trabajar en paralelo sobre microservicios
cs start auth-service --agent @backend-lead
cs start customers-service --agent @fullstack-worker-a
cs start sales-service --agent @fullstack-worker-b
cs start inventory-service --agent @fullstack-worker-b
cs start pos-gateway --agent @backend-lead
```

### Orquestador LangGraph - Tarea Crítica
```bash
# Invocar el orquestador con memoria persistente
cd tools/langgraph-orchestrator
source .venv/bin/activate  # o .venv\Scripts\activate en Windows
python orchestrator.py

# O usar directamente:
python -m orchestrator --task "describir tarea" --service "nombre-servicio"
```

### Flujo Recomendado para Tareas Críticas
1. Ejecutar `sequential-thinking` para análisis estructurado
2. Si es alta complejidad: usar `claude-squad` para paralelismo
3. Si requiere aprendizaje continuo: invocar LangGraph orquestador
4. Actualizar `MEMORIA_PROYECTO.md` con decisiones clave
5. Verificar `ERRORES_EVITAR.md` para anti-patrones

### Comandos Prontos para Usar
- `npm run typecheck && npm run lint && npm test` (Frontend)
- `pytest && ruff check . && mypy .` (Backend)
- `cs --help` (Claude Squad)
- `python orchestrator.py` (LangGraph)
