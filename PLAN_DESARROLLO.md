# Plan de Desarrollo Hanout POS - Arquitectura Hexagonal DDD/CQRS

## Skills y Agentes Especializados

### Arquitectura y Diseño
- `@principal-architect` (opus) - **DDD + Hexagonal + Clean Architecture**
- `@military-sec-audit` (opus) - **OWASP ASVS L3 + ISO 27001**
- `@db-architect` (opus) - **PostgreSQL + Event Store**
- `@frontend-engineer` (sonnet) - **React Native Component Architecture**

### Desarrollo por Dominios
- `@fullstack-worker-a` (sonnet) - **Dominio: Clientes + Créditos (CQRS)**
- `@fullstack-worker-b` (sonnet) - **Dominio: Ventas/POS + Inventario**
- `@backend-lead` (opus) - **API Gateway + Rate Limiting**

### Calidad y Seguridad
- `@qa-sdet` (sonnet) - **TDD + Property-Based Testing**
- `@code-reviewer` (opus) - **ADR + Architecture Compliance**
- `@devops-iac` (sonnet) - **Terraform + CI/CD Multi-repo**

---

## ISO/Certificados a Aplicar (Update)

### Arquitectura y Diseño
- **ISO/IEC 42010**: Arquitectura de sistemas - *Identificación de patrones*
- **ISO/IEC 25012**: Calidad de datos - *Data Quality Requirements*
- **IEEE 1471**: Patrones arquitectónicos

### Desarrollo con DDD
- **Domain-Driven Design**: Bounded Contexts separados
- **EventStorming**: Modelado colaborativo
- **Domain Events**: Integración entre micro-repos

### Arquitectura Hexagonal (Ports/Adapters)
- **Ports externos**: APIs, bases de datos, relojos, generadores ID
- **Adapters internos**: Implementaciones concretas
- **Pure Domain**: Sin dependencias externas

### CQRS + Event Sourcing
- **Command Side**: Write model (PostgreSQL)
- **Query Side**: Read model (Materializado)
- **Event Store**: PostgreSQL con logical replication

---

## Estructura de Repositorios Separados

```
hanout-systems/
├── hanout-auth-service/          # @backend-lead
│   ├── src/
│   │   ├── api/                 # Auth endpoints (JWT, PIN, Biometric)
│   │   ├── domain/
│   │   │   ├── User (aggregate)
│   │   │   ├── Auth (value objects)
│   │   │   ├── Events (UserCreated, LoginAttempt)
│   │   │   └── Repositories (Port)
│   │   ├── infra/
│   │   │   ├── PostgresAdapter
│   │   │   └── JwtAdapter
│   │   └── application/
│   │       ├── Commands (Login, Register)
│   │       └── UseCases
├── hanout-customers-service/     # @fullstack-worker-a
│   ├── src/
│   │   ├── domain/
│   │   │   ├── Customer (aggregate, identity)
│   │   │   ├── CreditAccount (aggregate root)
│   │   │   ├── Debt (value object)
│   │   │   └── Events (CustomerCreated, DebtAdded, PaymentMade)
│   │   ├── application/         # CQRS Commands
│   │   │   ├── Commands/
│   │   │   ├── Events/
│   │   │   └── Projections/
│   │   └── infra/               # PostgreSQL, Redis cache
├── hanout-sales-service/         # @fullstack-worker-b
│   ├── src/
│   │   ├── domain/
│   │   │   ├── Sale (aggregate)
│   │   │   ├── Cart (entity)
│   │   │   ├── Product (entity)
│   │   │   └── Events (SaleStarted, ItemAdded, SaleCompleted)
│   │   ├── application/         # CQRS + TDD
│   │   └── infra/
├── hanout-inventory-service/     # @fullstack-worker-b
│   ├── src/
│   │   ├── domain/
│   │   │   ├── Product (aggregate)
│   │   │   ├── Stock (value object)
│   │   │   └── Events (StockAdjusted, ProductAdded)
│   │   └── application/
├── hanout-pos-gateway/           # @backend-lead
│   └── src/
│       ├── api/                 # GraphQL + REST facade
│       ├── gateway/             # Service mesh (Envoy config)
│       └── sync/                # Event consumers
├── frontend-hanout/              # @frontend-engineer
│   └── app/
│       ├── features/
│       │   ├── auth/            # Login, PIN, Biometric
│       │   ├── customers/       # Credit management
│       │   ├── sales/           # POS interface
│       │   └── inventory/       # Stock management
│       └── components/
├── docs/
│   ├── ARCHITECTURE.md          # @principal-architect
│   ├── ADR/                     # Architecture Decisions
│   └── SECURITY.md              # @military-sec-audit
└── terraform/                   # @devops-iac
    ├── modules/
    └── environments/
```

---

## Arquitectura Hexagonal DDD/CQRS Detallada

### Bounded Contexts

#### 1. Auth Context (`hanout-auth-service`)
```
[Web/API] → [AuthController] → [AuthService] → [UserRepository]
                                 ↑
                           [AuthEventPublisher] → Kafka/Redis
```

#### 2. Customer Context (`hanout-customers-service`)
```
[Command Side]        [Event Side]
[AddDebtCmd]          [DebtAddedEvent]
[MakePaymentCmd]      [PaymentMadeEvent]
[RegisterCustomer]    [CustomerProjection → Read Model]

Read Model: PostgreSQL + Materialized Views
Write Model: PostgreSQL + Event Table
```

#### 3. Sales Context (`hanout-sales-service`)
```
[POS Scanner] → [SaleController] → [StartSaleUseCase] → [SaleRepository]
[Add Item] → [AddItemUseCase]
[Complete Sale] → Transaction Boundary (ACID)
```

---

## Cómo Comenzar (TDD/DDD por Dominio)

### Sprint 1: Auth Service + Security Foundation

#### Paso 1: Threat Model (ISO 27001 + OWASP)
```bash
# Invocar a @military-sec-audit
1. Crear threat model con diagram MITRE ATT&CK
2. Identificar vectores: PIN brute force, JWT replay, biometric spoofing
3. Controles: Argon2id, rate limiting, session hijacking prevention
4. Documentar en docs/SECURITY.md
```

#### Paso 2: Arquitectura Base (Hexagonal)
```bash
# Invocar a @principal-architect
1. Definir puertos: UserRepository (Port), JwtService (Port)
2. Definir adapters: PostgresUserAdapter, LocalBiometricsAdapter
3. Crear ADR-001: Hexagonal Architecture Selection
4. Plantilla clean arch en cada servicio
```

#### Paso 3: TDD Implementation
```
// Estructura TDD por dominio:
/domain
  /Customer.test.ts      # Especificación (Given-When-Then)
  /Customer.ts           # Implementación mínima
  /Events/
/application/
  /commands/
  /events/
```

---

## Reglas Técnicas por Servicio

### hanout-auth-service/
- **Lenguaje**: Python 3.11 + FastAPI
- **Patrones**: Decorator (auth), Strategy (biometrics)
- **Pruebas**: pytest + property-based (hypothesis)
- **Eventos**: UserLoginAttempted, BiometricAuthenticated

### hanout-customers-service/
- **Lenguaje**: Python 3.11 + FastAPI
- **Patrones**: Aggregate Root, Domain Events, CQRS
- **Pruebas**: pytest + unittest + contract tests
- **Eventos**: CustomerCreated, DebtAdded, PaymentMade

### hanout-sales-service/
- **Lenguaje**: Python 3.11 + FastAPI
- **Patrones**: Saga (distributed transaction), State Machine
- **Pruebas**: pytest + integration tests con PostgreSQL
- **Eventos**: SaleCreated, ItemAdded, SaleCompleted

---

## ISO 27001 Control Implementation Matrix

| Control | Dominio | Implementación | Verificado |
|---------|---------|----------------|------------|
| A.6.1.1 | Todos | Roles y responsabilidades documentadas | |
| A.6.1.2 | Todos | Segregation of duties (auth vs sales) | |
| A.9.2.1 | Auth | Autenticación múltiple (password + biometric) | |
| A.9.2.3 | Auth | Gestión de contraseñas (Argon2id) | |
| A.9.4.2 | Todos | Privilegios basados en roles (customer/sales/admin) | |
| A.10.1.1 | Todos | Encriptación datos sensibles (ChaCha20-Poly1305) | |
| A.12.1.2 | DevOps | Change management (IR, PR, CI) | |
| A.12.3.1 | DevOps | Backup encriptado (automático, diario) | |
| A.14.2.5 | Todos | Seguridad en desarrollo (SDLC) | |

---

## Código de Inicio - Plantilla DDD Hexagonal

```python
# src/domain/customer/Customer.py (DDD Aggregate)
from dataclasses import dataclass
from typing import List

@dataclass
class Customer:
    """Aggregate Root - Customer Context"""
    id: str
    name: str
    phone: str
    credit_limit: Decimal
    current_debt: Decimal = Decimal("0")

    def add_debt(self, amount: Decimal, item_description: str) -> DebtAdded:
        """Domain behavior - encapsula regla de negocio"""
        if self.current_debt + amount > self.credit_limit:
            raise DebtLimitExceeded()
        self.current_debt += amount
        return DebtAdded(customer_id=self.id, amount=amount, description=item_description)

    def make_payment(self, amount: Decimal) -> PaymentMade:
        """Domain behavior - encapsula regla de negocio"""
        self.current_debt -= amount
        return PaymentMade(customer_id=self.id, amount=amount)

# src/application/commands/AddDebt.py
@dataclass
class AddDebtCommand:
    customer_id: str
    amount: Decimal
    description: str

class AddDebtHandler:
    def __init__(self, customer_repo: CustomerRepository, event_publisher: EventPublisher):
        self.customer_repo = customer_repo
        self.event_publisher = event_publisher

    async def handle(self, command: AddDebtCommand) -> None:
        customer = await self.customer_repo.get(command.customer_id)
        event = customer.add_debt(command.amount, command.description)
        await self.customer_repo.save(customer)
        await self.event_publisher.publish(event)
```

---

## TDD Workflow (Por Dominio)

### Red-Green-Refactor para CQRS
```
1. RED: Escribir test para Command (p.ej. AddDebtCommand)
   - Test debe fallar (no existe la funcionalidad)
   
2. GREEN: Implementar mínimo código para pasar el test
   - Solo el código necesario en el dominio
   
3. REFACTOR: Mejorar estructura sin romper tests
   - Aplicar DDD, extraer value objects
   
4. REPEAT: Siguiente comportamiento...
```

---

## Próximos Pasos (Inmediatos)

1. **Crear repositorios base**:
   ```bash
   mkdir -p hanout-{auth,customers,sales,inventory,pos-gateway}
   ```

2. **@principal-architect**: Generar ADR-001 con decisiones arquitectónicas

3. **@military-sec-audit**: Crear threat model OWASP ASVS L3

4. **@db-architect**: Diseñar schema hexagonal con PostgreSQL

5. **Inicializar CI/CD**: GitHub Actions multi-repo con matrix de validación

---

## Referencias Técnicas

- **Domain-Driven Design**: Evans, "Domain-Driven Design Book Club"
- **Clean Architecture**: Robert Martin, "Clean Architecture"
- **CQRS**: Greg Young, "CQRS Journey"
- **OWASP ASVS v4.0.3**: Application Security Verification Standard
- **ISO 27001:2022**: Information Security Management
- **TDD**: Kent Beck, "Test-Driven Development By Example"