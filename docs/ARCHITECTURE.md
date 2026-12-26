# ARCHITECTURE.md - Hexagonal DDD Architecture

## Hanout POS System Architecture

### Overview
Multi-repository microservices architecture following:
- **Hexagonal Architecture** (Ports & Adapters)
- **Domain-Driven Design** (Bounded Contexts)
- **CQRS Pattern** (Command/Query separation)
- **Event Sourcing** (Audit trail)

---

## Repository Structure

```
hanout-systems/
├── hanout-auth-service/          # @backend-lead
│   └── Port/CustomerRepository.ts
│   └── Adapter/PostgresCustomerAdapter.ts
│
├── hanout-customers-service/     # @fullstack-worker-a
│   └── CQRS: Commands, Events, Read Model
│
├── hanout-sales-service/         # @fullstack-worker-b
│
├── hanout-inventory-service/
│
├── hanout-pos-gateway/           # @backend-lead
│
├── frontend-hanout/              # @frontend-engineer
│
├── terraform/                    # @devops-iac
│
└── docs/
```

---

## Layer Definitions (Clean Architecture)

### 1. Domain Layer (Pure Business Logic)
```typescript
// src/domain/customer/Customer.ts
export class Customer {
  // No dependencies on frameworks
  addDebt(amount: Decimal, description: string): DebtAdded {
    if (this.currentDebt.plus(amount).gt(this.creditLimit)) {
      throw new Error('DEBT_LIMIT_EXCEEDED')
    }
    this.currentDebt = this.currentDebt.plus(amount)
  }
}
```

### 2. Application Layer (Use Cases)
```typescript
// src/application/commands/AddDebt.ts
export class AddDebtHandler {
  constructor(
    private customerRepo: CustomerRepository,  // Port
    private eventPublisher: EventPublisher     // Port
  ) {}

  async handle(cmd: AddDebtCommand): Promise<void> {
    const customer = await this.customerRepo.findById(cmd.customerId)
    const event = customer.addDebt(cmd.amount, cmd.description)
    await this.customerRepo.save(customer)
    await this.eventPublisher.publish(event)
  }
}
```

### 3. Infrastructure Layer (Adapters)
```typescript
// src/infrastructure/PostgresCustomerAdapter.ts
export class PostgresCustomerAdapter implements CustomerRepository {
  async findById(id: string): Promise<Customer> {
    // Implementation with Prisma/SQL
  }
}
```

### 4. Presentation Layer (Controllers/Views)
```typescript
// src/api/CustomerController.ts
@PostMapping('/customers/{id}/debt')
async addDebt(@Path('id') id: string, @Body cmd: AddDebtCommand) {
  await useCase.handle(cmd)
}
```

---

## Bounded Context Diagrams

### Auth Context Boundary
```
┌──────────────────────────────────┐
│  hanout-auth-service             │
│  ┌────────────────────────────┐ │
│  │  Domain: User, Session     │ │
│  │  ───────────────────────────│ │
│  │  Ports: UserRepository     │ │
│  │  ───────────────────────────│ │
│  │  Adapters: Postgres, Redis │ │
│  └────────────────────────────┘ │
│              │                   │
│         External Events          │
└─────────────────┬────────────────┘
                  │
```

### Customers Context (TDD/CQRS)
```
┌──────────────────────────────────┐
│  hanout-customers-service        │
│  ┌────────────────────────────┐ │
│  │  Write Model (Commands)    │ │
│  │  ───────────────────────────│ │
│  │  AddDebt                   │ │
│  │  MakePayment               │ │
│  ───────────────────────────────│
│  │  Read Model (Projections)   │ │
│  │  ───────────────────────────│ │
│  │  CustomerSummaryView       │ │
│  │  OutstandingDebtsView      │ │
│  └────────────────────────────┘ │
│              │                   │
│      Event Store (PostgreSQL)     │
└──────────────────────────────────┘
```

---

## CQRS Implementation

### Command Side (Write Model)
```
Command → Handler → Aggregate → Event → Repository → Event Store
```

### Query Side (Read Model)
```
Event → Projection → Read Model → Query Handler → DTO → API
```

---

## Event Sourcing Flow

```typescript
// CustomerCreated event
{
  type: 'CustomerCreated',
  aggregateId: 'cust_123',
  data: { name: 'Ahmed', phone: '+212...' },
  timestamp: '2026-12-17T10:00:00Z',
  eventId: 'evt_abc123'
}

// DebtAdded event
{
  type: 'DebtAdded',
  aggregateId: 'cust_123',
  data: { amount: '500', description: 'Bread' },
  previousStateHash: 'sha256:...',
  timestamp: '2026-12-17T10:05:00Z',
  eventId: 'evt_def456'
}
```

---

## Service Communication

### API Gateway
```
Client → GraphQL/Mutation → Gateway → Service (HTTP/gRPC)
```

### Event Bus
```
Service A → Kafka/Redis → Service B Consumer → Update Read Model
```

### Database
- PostgreSQL (transactional)
- Redis (caching, events)

---

## Security Boundaries

### mTLS Communication
```yaml
# envoy.yaml
static_resources:
  listeners:
  - filter_chains:
    - transport_socket:
        name: envoy.transport_sockets.tls
        typed_config:
          common_tls_context:
            tls_certificates:
            - certificate_chain: { filename: "/certs/service.crt" }
              private_key: { filename: "/certs/service.key" }
```

### Row-Level Security
```sql
CREATE POLICY tenant_isolation ON customers
FOR ALL TO public
USING (tenant_id = current_setting('app.tenant_id'));
```

---

## Development Workflow (TDD)

```
1. Write failing test (Customer.test.ts)
2. Write minimal implementation to pass (Customer.ts)
3. Refactor with confidence
4. Add edge cases
5. Integration tests
6. Deploy with validation
```

---

## References

- *Domain-Driven Design* - Eric Evans
- *Clean Architecture* - Robert C. Martin
- ADR-001: Hexagonal Architecture
- ADR-002: CQRS Pattern (pending)
- docs/SECURITY.md