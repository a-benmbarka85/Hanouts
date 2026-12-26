# ADR-001: Arquitectura Hexagonal con Clean Architecture y DDD para Hanout POS

**Estado:** Propuesto  
**Fecha:** 2026-12-17  
**Autores:** @principal-architect  
**Dominios Afectados:** Todos los microservicios

---

## Tabla de Contenidos

1. [Contexto y Problema](#contexto-y-problema)
2. [Decisión](#decisión)
3. [Opciones Consideradas](#opciones-consideradas)
4. [Arquitectura Propuesta](#arquitectura-propuesta)
5. [Bounded Contexts](#bounded-contexts)
6. [Implementación CQRS para Customer Context](#implementación-cqrs-para-customer-context)
7. [Diagramas](#diagramas)
8. [Consecuencias](#consecuencias)

---

## Contexto y Problema

El sistema POS Hanout requiere:

- Escalabilidad horizontal para múltiples terminales POS
- Protección de IP con ISO 27001 + OWASP ASVS L3
- Soporte offline con sincronización posterior
- Operaciones críticas de crédito/deuda que requieren integridad ACID
- Traducción a árabe (RTL), francés y español
- Un código mantenible con equipo distribuido

---

## Decisión

Adoptar **Arquitectura Hexagonal (Ports/Adapters)** con **Clean Architecture** sobre **Domain-Driven Design (DDD)** con **CQRS** para los dominios críticos.

**Justificación:** Separación clara de responsabilidades, testabilidad sin dependencias externas, y capacidad de evolución sin romper el dominio.

---

## Opciones Consideradas

| Opción | Pros | Contras | Decisión |
|--------|------|---------|----------|
| Monolito tradicional | Simplicidad inicial | Acoplamiento, escalabilidad limitada | **RECHAZADO** |
| Microservicios sin arquitectura | Escalabilidad | Sin consistencia, difícil test | **RECHAZADO** |
| Hexagonal + DDD | Aislamiento dominio, testables, evolucionables | Curva de aprendizaje | **ACEPTADO** |
| Event Sourcing puro | Histórico completo | Complejidad innecesaria | **RECHAZADO** |

---

## Arquitectura Propuesta

### Estructura de Carpetas (por servicio)

```
hanout-{service}/
├── src/
│   ├── domain/                  # Núcleo del dominio
│   │   ├── entities/            # Entidades (Customer, Sale, Product)
│   │   ├── value_objects/       # Value Objects (Money, Debt, Stock)
│   │   ├── aggregates/          # Aggregates roots
│   │   ├── events/              # Domain Events
│   │   └── exceptions/          # Domain Exceptions
│   ├── application/             # Casos de uso
│   │   ├── commands/            # CQRS Commands
│   │   ├── queries/             # CQRS Queries
│   │   ├── events/              # Integration Events
│   │   ├── dtos/                # Data Transfer Objects
│   │   └── ports/               # Interfaces (puertos)
│   ├── infrastructure/          # Implementaciones concretas
│   │   ├── persistence/           # Repositories (adapters)
│   │   ├── messaging/           # Kafka, Redis adapters
│   │   ├── security/            # JWT, Argon2 adapters
│   │   └── clock/               # Clock adapter
│   ├── adapters/                # Entry/Exit adapters
│   │   ├── primary/             # Controllers, Handlers
│   │   └── secondary/           # Gateways, Repositories
│   └── config/                  # Dependency injection, settings
├── tests/                       # Tests unitarios e integración
└── docs/                        # Documentación del servicio
```

### Reglas Fundamentales

1. **Dependency Rule:** El dominio no puede depender de nada externo
2. **Ports/Adapters:** Interfaces en el dominio, implementaciones en infrastructure
3. **DDD:** Aggregates con consistencia transaccional clara
4. **CQRS:** Separar comandos (escritura) de consultas (lectura) en dominios críticos
5. **Clean Boundaries:** Validar en los boundary ports (Zod/Pydantic)

---

## Bounded Contexts

### 1. Auth Context (`hanout-auth-service`)

**Responsabilidad:** Autenticación y autorización

**Puertos:**
- `UserRepository` (CRUD usuarios)
- `AuthServicePort` (verificación credenciales)
- `BiometricsPort` (huella, reconocimiento)

**Adapters:**
- `PostgresUserAdapter`
- `LocalBiometricsAdapter`
- `JwtAdapter`

### 2. Customer Context (`hanout-customers-service`)

**Responsabilidad:** Gestión de clientes, créditos y deudas

**Puertos:**
- `CustomerRepository`
- `CreditAccountRepository`
- `PaymentGatewayPort`

**Adapters:**
- `PostgresCustomerAdapter`
- `RedisCacheAdapter`

### 3. Sales Context (`hanout-sales-service`)

**Responsabilidad:** Operaciones POS, carrito, ventas

**Puertos:**
- `SaleRepository`
- `ProductCatalogPort`
- `PaymentProcessorPort`

**Adapters:**
- `PostgresSaleAdapter`
- `StripePaymentAdapter`

### 4. Inventory Context (`hanout-inventory-service`)

**Responsabilidad:** Gestión de productos y stock

**Puertos:**
- `ProductRepository`
- `StockRepository`

**Adapters:**
- `PostgresProductAdapter`

### 5. POS Gateway (`hanout-pos-gateway`)

**Responsabilidad:** API Gateway, orquestación, sincronización offline

**Puertos:**
- `SyncServicePort`
- `EventBusPort`

**Adapters:**
- `KafkaEventBusAdapter`
- `OfflineSyncAdapter`

---

## Implementación CQRS para Customer Context

### Command Side (Write Model)

```python
# src/application/commands/add_debt.py
from dataclasses import dataclass
from decimal import Decimal

@dataclass
class AddDebtCommand:
    customer_id: str
    amount: Decimal
    description: str
    cashier_id: str

class AddDebtHandler:
    def __init__(self,
                 customer_repo: CustomerRepository,
                 event_publisher: EventPublisher):
        self.customer_repo = customer_repo
        self.event_publisher = event_publisher

    async def handle(self, command: AddDebtCommand) -> None:
        customer = await self.customer_repo.get(command.customer_id)
        event = customer.add_debt(command.amount, command.description)
        await self.customer_repo.save(customer)
        await self.event_publisher.publish(event)
```

### Query Side (Read Model)

```python
# src/application/queries/get_customer_debt.py
@dataclass
class CustomerDebtDto:
    customer_id: str
    name: str
    phone: str
    current_debt: Decimal
    credit_limit: Decimal
    debt_ratio: Decimal

class GetCustomerDebtQuery:
    def __init__(self, customer_repo: CustomerReadRepository):
        self.customer_repo = customer_repo

    async def handle(self, customer_id: str) -> CustomerDebtDto:
        return await self.customer_repo.get_debt_projection(customer_id)
```

### Domain Events

```python
# src/domain/events/debt_added.py
from dataclasses import dataclass
from decimal import Decimal
from datetime import datetime

@dataclass(frozen=True)
class DebtAdded:
    customer_id: str
    amount: Decimal
    description: str
    timestamp: datetime
    cashier_id: str

    @property
    def event_type(self) -> str:
        return "debt_added"
```

---

## Diagramas

### Arquitectura Hexagonal General

```mermaid
graph TB
    subgraph "Presentación (Adapters Primarios)"
        API[API Controller]
        CLI[CLI Handler]
    end

    subgraph "Aplicación (Use Cases)"
        USE[Use Cases]
        PUB[Event Publisher]
    end

    subgraph "Dominio (Núcleo)"
        ENT[Entities]
        VAL[Value Objects]
        AGG[Aggregate Roots]
        EV[Domain Events]
        EXCEPT[Exceptions]
    end

    subgraph "Infraestructura (Adapters Secundarios)"
        DB[Postgres Adapter]
        CACHE[Redis Adapter]
        EMAIL[Email Adapter]
        PAYMENT[Payment Gateway]
    end

    API --> USE
    CLI --> USE
    USE --> ENT
    USE --> VAL
    AGG --> ENT
    ENT --> EV
    EV --> PUB
    USE --> DB
    USE --> CACHE
    USE --> PAYMENT
    USE --> EMAIL
    DB --> ENT
```

### Customer Context con CQRS

```mermaid
graph TD
    subgraph "Command Side (Write Model)"
        CMD1[AddDebtCommand]
        CMD2[MakePaymentCommand]
        CMD3[RegisterCustomerCommand]
        H1[AddDebtHandler]
        H2[MakePaymentHandler]
        H3[RegisterCustomerHandler]
        EV1[DebtAddedEvent]
        EV2[PaymentMadeEvent]
        EV3[CustomerCreatedEvent]
        AGG[Customer Aggregate]
    end

    subgraph "Query Side (Read Model)"
        Q1[GetCustomerDebtQuery]
        Q2[GetCustomerHistoryQuery]
        Q3[ListCustomersQuery]
        PROJ1[CustomerDebtProjection]
        PROJ2[CustomerHistoryProjection]
        PROJ3[CustomersListProjection]
        DB_READ[(PostgreSQL Read)]
    end

    subgraph "Event Store (Write Model)"
        DB_WRITE[(PostgreSQL Write)]
    end

    CMD1 --> H1 --> AGG --> EV1 --> DB_WRITE
    CMD2 --> H2 --> AGG --> EV2 --> DB_WRITE
    CMD3 --> H3 --> AGG --> EV3 --> DB_WRITE

    EV1 --> PROJ1 --> DB_READ
    EV2 --> PROJ1 --> DB_READ
    EV3 --> PROJ2 --> DB_READ
    EV3 --> PROJ3 --> DB_READ

    Q1 --> PROJ1
    Q2 --> PROJ2
    Q3 --> PROJ3
```

### Flujo de Crédito/Deuda (Customer Context)

```mermaid
flowchart LR
    A[POS Operator] --> B[Add Credit/Debt UI]
    B --> C{Type}
    C -->|Credit| D[AddDebtCommand]
    C -->|Payment| E[MakePaymentCommand]
    D --> F[Customer.add_debt()]
    F --> G[DebtAdded Event]
    E --> H[Customer.make_payment()]
    H --> I[PaymentMade Event]
    G --> J[PostgreSQL Transaction]
    I --> J
    J --> K[Customer Projection]
    K --> L[Read Model Updated]
    L --> M[Customer Dashboard]
```

---

## Consecuencias

### Positivas

1. **Aislamiento de dominio:** El núcleo del dominio es completamente independiente
2. **Testabilidad:** Tests unitarios sin dependencias externas
3. **Evolución:** Facilidad para cambiar implementaciones (DB, messaging)
4. **Seguridad:** Boundary validation clara con Zod/Pydantic
5. **OWASP ASVS L3 compliance:** Separación clara de responsabilidades

### Negativas

1. **Curva de aprendizaje:** Equipo necesita tiempo para dominar el patrón
2. **Verbosity inicial:** Más archivos, más interfaces que monolito
3. **Complejidad para casos simples:** Overkill para operaciones triviales

### Mitigaciones

- Documentación detallada en `docs/`
- Plantillas de código para nuevos servicios
- Code reviews con `@code-reviewer` para consistencia

---

## Referencias

- [Domain-Driven Design - Evans](https://_domaindrivendesign.org/)
- [Clean Architecture - Robert C. Martin](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [CQRS Journey - Greg Young](https://github.com/gregoryyoung/DDD)
- [OWASP ASVS v4.0.3](https://owasp.org/www-project-application-security-verification-standard/)

---

## Próximos Pasos

1. Crear implementación base de `Customer` en `hanout-customers-service`
2. Definir repositorios y puertos
3. Escribir tests con TDD
4. Implementar CQRS para el flujo de débito/pago

---

**Firma:**  
@principal-architect - OPUS 4.5  
Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>