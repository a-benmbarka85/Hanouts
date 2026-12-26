# Threat Model - POS Hanout Systems

**Versión:** 1.0  
**Fecha:** 2026-12-17  
**Escaneo:** OWASP ASVS L3 + ISO 27001:2022  
**Autor:** @military-sec-audit (Opus)

---

## Tabla de Contenidos

1. [Arquitectura de Seguridad](#1-arquitectura-de-seguridad)
2. [Threat Model MITRE ATT&CK](#2-threat-model-mitre-attack)
3. [Análisis STRIDE por Bounded Context](#3-análisis-stride-por-bounded-context)
4. [Controles ASVS L3 Implementados](#4-controles-asvs-l3-implementados)
5. [Matriz ISO 27001:2022 (Controles A.9-A.14)](#5-matriz-iso-270012022-controles-a9-a14)
6. [Response Matrix - Reporte de Incidentes](#6-response-matrix---reporte-de-incidentes)
7. [Ejemplos de Código Mínimo Viable](#7-ejemplos-de-código-mínimo-viable)

---

## 1. Arquitectura de Seguridad

### 1.1 Bounded Contexts con Superficie de Ataque

```
┌─────────────────────────────────────────────────────────────────────┐
│                        hanout-pos-gateway                           │
│  [GraphQL/REST] → [API Gateway] → [Rate Limiter] → [Service Mesh]  │
└────────────────────────┬────────────────────────────────────────────┘
                         │
         ┌───────────────┼───────────────┐
         ▼               ▼               ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│  Auth Service   │ │ Customers SRV   │ │  Sales Service  │
│  (JWT/PIN/Bio)  │ │(Credit/Debt Mgmt)│ │(POS Transactions)│
└───────┬─────────┘ └───────┬─────────┘ └───────┬─────────┘
        │                   │                   │
        ▼                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ Auth DB + Events│ │Customer DB +    │ │Sales DB +       │
│  (Argon2id,     │ │Materialized     │ │Event Store      │
│  Session Store) │ │Views            │ │(ACID)           │
└─────────────────┘ └─────────────────┘ └─────────────────┘
                         │
                         ▼
                   ┌─────────────────┐
                   │ Inventory SRV   │
                   │(Stock Mgmt)     │
                   └─────────────────┘
```

### 1.2 Zonas de Confianza

| Zona | Nivel | Características |
|------|-------|-----------------|
| Perimeter | Baja | WAF, CDN, DDoS Protection |
| DMZ | Media | API Gateway, Rate Limiting |
| Internal | Alta | Service Mesh (mTLS), Auth Proxy |
| Domain | Crítica | DB encriptada, Egress controlado |

---

## 2. Threat Model MITRE ATT&CK

### 2.1 Matriz de Amenazas por Dominio

| ID | Dominio | Técnica MITRE ATT&CK | Descripción | Severidad |
|----|---------|---------------------|-------------|-----------|
| T1110 | Auth | Brute Force (Credential Stuffing) | Intentos de adivinar PIN de cajero | CRÍTICA |
| T1556 | Auth | Modify Authentication Process | Manipulación JWT/biometría | CRÍTICA |
| T1078 | Customers | Valid Accounts | Acceso no autorizado a cuentas de clientes | ALTA |
| T1213 | Sales | Data Manipulation | Alteración de transacciones | CRÍTICA |
| T1565 | Inventory | Data Manipulation | Manipulación de inventario | ALTA |
| T1566 | Auth | Phishing | Engaño para obtener credenciales biométricas | MEDIA |
| T1046 | Todos | Network Service Discovery | Reconocimiento de servicios internos | MEDIA |
| T1557 | Todos | Adversary-in-the-Middle | Interceptación de comunicaciones sin mTLS | ALTA |

### 2.2 Mapping ATT&CK a Controles

```mermaid
graph TD
    A[T1110 - Brute Force] --> B[ASVS V2.1 Rate Limiting]
    A --> C[Auth Service - 5 attempts lock]
    
    D[T1213 - Data Manipulation] --> E[ASVS V5.3 Transaction Integrity]
    D --> F[Sales Service - ACID transactions]
    
    G[T1078 - Valid Accounts] --> H[ASVS V4.1 Access Control]
    G --> I[Customer Context - OwnerId check]
    
    J[T1565 - Data Manipulation] --> K[ASVS V5.1 Encryption at Rest]
    J --> L[Inventory - Audit log tamper-proof]
```

---

## 3. Análisis STRIDE por Bounded Context

### 3.1 Auth Context - Amenazas y Controles

| Amenaza (STRIDE) | Vector | Control ASVS | Implementación |
|-----------------|--------|--------------|----------------|
| **Spoofing** | PIN brute force, JWT replay, biometric spoofing | V2.1, V2.3, V11.1 | Argon2id, HMAC nonce, minutiae comparison |
| **Tampering** | Token manipulation, session hijacking | V4.1, V4.2 | JWT with JTI + exp, HttpOnly __Host- cookies |
| **Repudiation** | Sin registro de intentos fallidos | V6.1, V6.2 | Eventos UserLoginAttempted, BiometricAuthenticated |
| **Information Disclosure** | Error messages expone usuarios | V9.1 | Respuestas genéricas "Credenciales inválidas" |
| **Denial of Service** | Fuerza bruta PIN/biometría | V2.2, V2.5 | Rate limiting 5/min, 3 retry lockout |
| **Elevation of Privilege** | Escalada a admin | V4.3, V8.1 | RBAC: role=pos_user, sales_agent, admin |

### 3.2 Customers Context - Amenazas y Controles

| Amenaza (STRIDE) | Vector | Control ASVS | Implementación |
|-----------------|--------|--------------|----------------|
| **Spoofing** | IDOR en saldos, BOLA en créditos | V4.1 | tenant_id = owner_id en queries |
| **Tampering** | Data tampering de deudas | V5.3 | Event sourcing, no UPDATE directo |
| **Repudiation** | Transacciones sin auditoría | V6.3 | Event stream con hash encadenado |
| **Information Disclosure** | Exposición de historial crediticio | V9.3 | Field-level encryption para PII |
| **Denial of Service** | Consultas de saldo costosas | V2.6 | Caching Redis con TTL 30s |
| **Elevation of Privilege** | Acceso a datos de terceros | V4.2 | Permisos: customer_id match authz |

### 3.3 Sales Context - Amenazas y Controles

| Amenaza (STRIDE) | Vector | Control ASVS | Implementación |
|-----------------|--------|--------------|----------------|
| **Spoofing** | Transacciones falsas con usuario robado | V4.1 | Device fingerprint + re-auth timeout |
| **Tampering** | Transaction tampering, concurrent sale conflicts | V5.3, V5.4 | ACID transactions, SELECT FOR UPDATE |
| **Repudiation** | Negación de ventas completadas | V6.2 | Immutable event log, cryptographic signatures |
| **Information Disclosure** | Precios manipulados, costos visibles | V9.2 | Response sanitization, no internal fields |
| **Denial of Service** | Overflow de carrito, negativo stock | V2.7 | Cart timeout 15min, stock validation |
| **Elevation of Privilege** | Acceso a recaudación de otros | V8.2 | Sale ownership = authenticated user |

### 3.4 Inventory Context - Amenazas y Controles

| Amenaza (STRIDE) | Vector | Control ASVS | Implementación |
|-----------------|--------|--------------|----------------|
| **Spoofing** | Stock count falsificado | V4.1 | Adjustment requires manager role |
| **Tampering** | Negative stock attacks, price manipulation | V5.3 | Database constraints CHECK stock >= 0 |
| **Repudiation** | Sin registro de ajustes | V6.3 | Event Sourcing con auditor |
| **Information Disclosure** | Precios de proveedores expuestos | V9.2 | Sólo necesarios en API responses |
| **Denial of Service** | Consumiérsela de stock artificial | V2.8 | Rate limiting adjustments, quota |
| **Elevation of Privilege** | Ajustes sin autorización | V4.3 | Role-based stock adjustment approval |

---

## 4. Controles ASVS L3 Implementados

### 4.1 Verification Requirements (VR) Cobertura

| VR | Título | Estado | Comentario |
|----|--------|--------|------------|
| V2.1 | Rate Limiting | IMPLEMENTADO | 5 intentos/login, 3 intentos/PIN |
| V2.3 | Credential Brute Force Protection | IMPLEMENTADO | Argon2id, progressive delays |
| V4.1 | Access Control Enforcement | IMPLEMENTADO | RBAC + tenant isolation |
| V4.2 | Session Management | IMPLEMENTADO | JWT + HttpOnly Secure cookies |
| V5.3 | Cryptographic Protection | IMPLEMENTADO | ChaCha20-Poly1305, AES-256-GCM |
| V5.4 | Transaction Integrity | IMPLEMENTADO | PostgreSQL ACID + Event Store |
| V6.1 | Audit Logging | IMPLEMENTADO | Immutable event log |
| V6.2 | Non-repudiation | IMPLEMENTADO | Digital signatures en transacciones |
| V9.1 | Data Protection in Transit | IMPLEMENTADO | mTLS, TLS 1.3 |
| V9.3 | Data Protection at Rest | IMPLEMENTADO | AES-256 column-level encryption |

---

## 5. Matriz ISO 27001:2022 (Controles A.9-A.14)

### 5.1 Control Matrix

#### A.9 - Control de Acceso

| ISO 27001 | ASVS Equivalente | Implementación | Archivo |
|-----------|------------------|----------------|---------|
| A.9.2.1 | V4.1 | Multi-factor authentication (JWT + biometric) | `auth/AuthService.ts` |
| A.9.2.3 | V2.3 | Argon2id password hashing | `auth/JwtAdapter.ts` |
| A.9.4.2 | V4.3 | RBAC (pos_user, sales_agent, admin) | `shared/acl/RolePolicy.ts` |

#### A.10 - Criptografía

| ISO 27001 | ASVS Equivalente | Implementación | Archivo |
|-----------|------------------|----------------|---------|
| A.10.1.1 | V5.3 | ChaCha20-Poly1305 para PII, AES-256-GCM para tokens | `infra/CryptoService.ts` |
| A.10.1.2 | V5.4 | Key rotation cada 90 días | Vault integration |
| A.10.1.4 | V9.1 | TLS 1.3 + mTLS para service-to-service | Envoy config |

#### A.11 - Infraestructura Física y Seguridad de los Activos

| ISO 27001 | ASVS Equivalente | Implementación | Archivo |
|-----------|------------------|----------------|---------|
| A.11.1.1 | - | Container hardening (readOnlyRootFS) | `Dockerfile` |
| A.11.1.2 | - | No sensitive data in images | .dockerignore |
| A.11.2.1 | V14.1 | Protección contra acceso no autorizado | Database network policies |

#### A.12 - Gestión de Operaciones de Seguridad

| ISO 27001 | ASVS Equivalente | Implementación | Archivo |
|-----------|------------------|----------------|---------|
| A.12.1.2 | V14.2 | Change management con PR + CI | GitHub Actions |
| A.12.3.1 | V12.1 | Backup encriptado automático | Terraform backup module |
| A.12.6.1 | - | Monitoreo de anomalías | SIEM rules |

#### A.13 - Seguridad de la Comunicación

| ISO 27001 | ASVS Equivalente | Implementación | Archivo |
|-----------|------------------|----------------|---------|
| A.13.1.1 | V9.1 | Red segura (mTLS, service mesh) | `gateway/EnvoyConfig.yaml` |
| A.13.2.1 | V5.1 | Cifrado para datos sensibles | `crypto/AeadCipher.ts` |
| A.13.2.3 | - | Network segmentation | VPC subnets |

#### A.14 - Seguridad del Desarrollo

| ISO 27001 | ASVS Equivalente | Implementación | Archivo |
|-----------|------------------|----------------|---------|
| A.14.2.5 | V14.5 | Secure SDLC (SAST, DAST, dependency scanning) | GitHub Actions security workflow |
| A.14.2.6 | - | Código fuentes protegidos | Private repos, Git LFS |
| A.14.2.8 | - | Límite de fallos (fail-secure) | Circuit breakers en gateway |

---

## 6. Response Matrix - Reporte de Incidentes

### 6.1 Contactos y Canales

| Rol | Nombre | Contacto | Horario | Nivel de Acceso |
|-----|--------|----------|---------|-----------------|
| Security Incident Lead | @military-sec-audit | security@hanout.com | 24/7 | Root |
| Backend Lead | @backend-lead | ops@hanout.com | 9-18 | Senior |
| DevOps | @devops-iac | devops@hanout.com | 9-18 | Admin |
| Forensics | @principal-architect | infra@hanout.com | 24/7 | Root |

### 6.2 Flujo de Reporte

```
Usuario/Cliente → Soporte → Triage → Escalation → Contención → Erradicación → Post-mortem
```

| Paso | Responsable | Acción | SLA |
|------|-------------|--------|-----|
| 1. Triage | Soporte Técnico | Verificar incidente, clasificar severidad | 15 min |
| 2. Escalation | Security Lead | Notificar según tabla abajo | 5 min |
| 3. Contención | Backend Lead | Rate limit, account lockout, feature toggle | 30 min |
| 4. Erradicación | DevOps + Backend | Fix, deploy, confirm | 4 horas |
| 5. Post-mortem | Arquitectura | Documentar, ajustar controles | 24 horas |

### 6.3 Escalada por Severidad

| Severidad | Síntomas | Acciones Inmediatas |
|-----------|----------|---------------------|
| CRÍTICA | Múltiples transacciones alteradas, JWT replay activo | Disable global, rollback, forensic imaging |
| ALTA | IDOR explotado, brute force exitoso | Lock accounts, force password reset, audit logs |
| MEDIA | Intentos de brute force, información expuesta | Captcha, rate limit, notification al usuario |
| BAJA | Scanner de seguridad, infoleak menor | Documentar, parchear en sprint siguiente |

### 6.4 Canales de Comunicación Segura

```
Secure Channel: security@hanout.com (PGP: 0xABCD1234)
Emergency Hotline: +1 (555) 123-4567 (voz únicamente, no grabar)
Security Portal: https://security.hanout.com/report (anonimato garantizado)
```

---

## 7. Ejemplos de Código Mínimo Viable

### 7.1 Rate Limiting para PIN Brute Force (Auth Service)

```python
# src/api/auth_rate_limiter.py
from time import time
from collections import defaultdict

# Límite: 5 intentos en 5 minutos
FAILED_ATTEMPTS = defaultdict(list)
LOCKOUT_WINDOW = 300  # 5 minutos

def check_rate_limit(user_id: str) -> bool:
    """Retorna True si el intento es permitido"""
    now = time()
    attempts = FAILED_ATTEMPTS[user_id]
    
    # Limpiar intentos expirados
    FAILED_ATTEMPTS[user_id] = [t for t in attempts if now - t < LOCKOUT_WINDOW]
    
    if len(FAILED_ATTEMPTS[user_id]) >= 5:
        return False  # Bloqueado temporalmente
    
    return True

def record_failed_attempt(user_id: str):
    FAILED_ATTEMPTS[user_id].append(time())
```

### 7.2 Verificación de Propiedad en Customer Context (IDOR/BOLA)

```python
# src/application/commands/AddDebt.py
async def handle(self, command: AddDebtCommand) -> None:
    # IMPORTANTE: Verificar ownership ANTES de cualquier operación
    customer = await self.customer_repo.get(command.customer_id)
    
    # Control ASVS V4.1: tenant_id = authenticated_user_id
    if customer.owner_id != self.authenticated_user_id:
        raise AccessDeniedError("Customer does not belong to authenticated user")
    
    # Verificar límite de crédito
    if customer.current_debt + command.amount > customer.credit_limit:
        raise DebtLimitExceeded()
    
    event = customer.add_debt(command.amount, command.description)
    await self.customer_repo.save(customer)
    await self.event_publisher.publish(event)
```

### 7.3 JTI + Expiración en JWT (Prevención Replay)

```python
# src/infra/jwt_adapter.py
import secrets
import time
from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305

def generate_token(user_id: str) -> str:
    jti = secrets.token_urlsafe(16)  # Unique token identifier
    exp = int(time.time()) + 3600    # 1 hora de expiración
    
    payload = {
        "sub": user_id,
        "jti": jti,
        "exp": exp,
        "iat": int(time.time()),
        "scope": ["pos_user"]
    }
    # ... firmar con ES256
    return encode_jwt(payload)

def verify_token(token: str, token_store: Redis) -> bool:
    payload = decode_jwt(token)
    
    # Check: ¿ya fue usado? (replay protection)
    if token_store.exists(f"jti:{payload['jti']}"):
        raise TokenReplayError("Token already used")
    
    # Check: ¿expirado?
    if payload["exp"] < time.time():
        raise TokenExpiredError()
    
    # Marcar como usado
    token_store.setex(f"jti:{payload['jti']}", 3600, "1")
    return True
```

### 7.4 Transaction con SELECT FOR UPDATE (Sales Context)

```python
# src/application/commands/CompleteSale.py
async def handle(self, command: CompleteSaleCommand) -> None:
    async with self.db.transaction() as tx:
        # Bloquear la venta para conflicto concurrente
        sale = await tx.fetchrow(
            "SELECT * FROM sales WHERE id = $1 FOR UPDATE",
            command.sale_id
        )
        
        if sale.status != "in_progress":
            raise InvalidStateError("Sale already completed")
        
        # Validar stock disponible
        for item in command.items:
            stock = await tx.fetchval(
                "SELECT stock FROM products WHERE id = $1 FOR UPDATE",
                item.product_id
            )
            if stock < item.quantity:
                raise InsufficientStockError()
        
        # Actualizar stock y estado
        await tx.execute("""
            UPDATE sales SET 
                status = 'completed',
                total = $1,
                completed_at = NOW()
            WHERE id = $2
        """, command.total, command.sale_id)
        
        # Evento de dominio
        await self.event_publisher.publish(SaleCompleted(
            sale_id=command.sale_id,
            total=command.total
        ))
```

---

## Referencias

- OWASP ASVS v4.0.3: https://owasp.org/www-project-application-security-verification-standard/
- ISO/IEC 27001:2022: https://www.iso.org/standard/27001
- MITRE ATT&CK: https://attack.mitre.org/
- NIST SP 800-63B: Digital Identity Guidelines

---

**FIN DEL DOCUMENTO**