# Database Schema Guide - Hanout POS

## Overview

Complete Prisma schemas and SQL migrations for 4 microservices with CQRS/Event Sourcing architecture.

---

## Quick Start

```bash
# Install Prisma CLI globally
npm install -g prisma

# Run migrations for each service
cd hanout-auth-service && npx prisma migrate dev --name init
cd hanout-customers-service && npx prisma migrate dev --name init
cd hanout-sales-service && npx prisma migrate dev --name init
cd hanout-inventory-service && npx prisma migrate dev --name init
```

---

## Service Schemas

### 1. Auth Service (`hanout-auth-service/prisma/`)
- **Purpose**: Authentication, authorization, tenant management
- **Key Models**: Tenant, User, AuditEvent, EventStore
- **Security**: pgcrypto, Argon2id password hashing

### 2. Customers Service (`hanout-customers-service/prisma/`)
- **Purpose**: Customer management, credit/debt tracking
- **Key Models**: Customer, Debt, Payment, EventStore, CustomerProjection
- **Business Rules**: Debt <= Credit Limit

### 3. Sales Service (`hanout-sales-service/prisma/`)
- **Purpose**: Point-of-sale transactions
- **Key Models**: Sale, SaleItem, CashSession, EventStore
- **State Machine**: OPEN → PENDING → COMPLETED/CANCELED

### 4. Inventory Service (`hanout-inventory-service/prisma/`)
- **Purpose**: Product catalog, stock movements
- **Key Models**: Product, Stock, StockMovement, EventStore
- **Integrity**: No negative stock

---

## Key Features

### Event Store Pattern
All services include an `EventStore` model for CQRS:
```prisma
model EventStore {
  id        String   @id @default(dbgenerated("uuid_generate_v7()")) @db.Uuid
  streamId  String   @db.VarChar(255)
  eventType String   @db.VarChar(100)
  eventData Json     @db.JsonB
  version   Int      @default(1)
  tenantId  String   @db.Uuid
  occurredAt DateTime @default(now())
}
```

### Tenant Isolation (RLS)
All tables have Row Level Security:
```sql
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "User_tenant_isolation" ON "User"
    USING (tenant_id = current_setting('app.tenant_id', true)::UUID);
```

### UUID v7 Primary Keys
Time-ordered UUIDs for better index performance:
```prisma
id String @id @default(dbgenerated("uuid_generate_v7()")) @db.Uuid
```

---

## Documentation

| File | Description |
|------|-------------|
| `PERFORMANCE_INDICES.md` | Index strategy, query patterns, maintenance |
| `SECURITY_RLS.md` | Row Level Security policies, tenant isolation, encryption |
| Individual `migration.sql` | Full SQL with comments |

---

## Check Constraints

| Table | Constraint |
|-------|------------|
| Customer | `currentDebt <= creditLimit` |
| Debt | `amount > 0` |
| Payment | `amount > 0` |
| Sale | `totalAmount >= 0` |
| SaleItem | `quantity > 0`, `totalPrice = quantity * price` |
| Stock | `quantity >= 0` |
| CashSession | `endTime >= startTime` |

---

## Indexes Summary

### Auth Service
- User: `tenantId + role`, `email` (hash)
- AuditEvent: `tenantId + action`, `tenantId + userId`, `createdAt`
- EventStore: `streamId + version`, `tenantId + streamId`

### Customers Service
- Customer: `tenantId`, `phone` (hash), active partial index
- Debt: `customerId`, `status`, `dueDate`, unpaid partial index
- Payment: `customerId`, `method`

### Sales Service
- Sale: `tenantId + status`, `cashierId`, `createdAt`
- SaleItem: `saleId`, `productId`
- CashSession: `tenantId + status`, `cashierId`, time indexes

### Inventory Service
- Product: `tenantId`, `sku` (hash), active partial index
- Stock: `quantity < minStock` partial index
- StockMovement: `productId`, `type`, `createdAt`

---

## Environment Variables

```bash
# .env file (all services)
DATABASE_URL="postgresql://user:pass@localhost:5432/hanout_db?schema=public"
```

---

## Security Checklist

- [x] RLS enabled on all tables
- [x] Password hashing (Argon2id)
- [x] Audit events append-only
- [x] Tenant context required
- [x] Check constraints for data integrity
- [x] No sensitive data logged