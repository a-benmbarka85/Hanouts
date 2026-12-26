# Database Schema Documentation - Hanout POS

## Overview

This directory contains PostgreSQL schema definitions for the Hanout POS system, designed for multi-tenant SaaS deployment with CQRS/Event Sourcing architecture.

---

## Services

| Service | Schema | Purpose |
|---------|--------|---------|
| Auth Service | `hanout-auth-service/prisma/` | Authentication, authorization, tenant management |
| Customers Service | `hanout-customers-service/prisma/` | Customer management, credit/debt tracking |
| Sales Service | `hanout-sales-service/prisma/` | Point-of-sale transactions, cash sessions |
| Inventory Service | `hanout-inventory-service/prisma/` | Product catalog, stock movements |

---

## Documentation

| Document | Description |
|----------|-------------|
| [PERFORMANCE_INDICES.md](./PERFORMANCE_INDICES.md) | Index strategy, query patterns, maintenance |
| [SECURITY_RLS.md](./SECURITY_RLS.md) | Row Level Security policies, tenant isolation, encryption |

---

## Technology Stack

- PostgreSQL 15+ with UUID v7 (uuid-ossp extension)
- pgcrypto for field-level encryption
- Prisma ORM (preview features enabled)
- Event Store pattern for CQRS

---

## Key Design Decisions

### 1. UUID v7 as Primary Keys
- Time-ordered for better index performance
- Collision-resistant across distributed systems
- Generated at DB level for consistency

### 2. Event Store Pattern
- Append-only events for audit trail
- Stream-based event replay for projections
- Cross-service event bus capability

### 3. Multi-Tenant Security
- Row Level Security (RLS) enabled on all tables
- Tenant context set per connection/transaction
- Default-deny policy enforcement

### 4. Zero-Downtime Migrations
- NoDROP statements
- Backward-compatible schema changes
- Idempotent migration scripts