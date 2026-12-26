-- ============================================================================
-- Customers Service - Initial Migration
-- ============================================================================
-- Zero-Downtime: No destructive changes, backward compatible
-- Security: Multi-tenant via tenant_id, encrypted sensitive data
-- Performance: UUIDs v7, partial indexes, check constraints

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create enum types
DO $$ BEGIN
    CREATE TYPE "Customer_status" AS ENUM ('ACTIVE', 'INACTIVE', 'BLOCKED', 'SUSPENDED');
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE 'Type "Customer_status" already exists';
END $$;

DO $$ BEGIN
    CREATE TYPE "Debt_status" AS ENUM ('PENDING', 'PAID', 'OVERDUE', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE 'Type "Debt_status" already exists';
END $$;

DO $$ BEGIN
    CREATE TYPE "Payment_method" AS ENUM ('CASH', 'CARD', 'MOBILE', 'BANK_TRANSFER');
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE 'Type "Payment_method" already exists';
END $$;

-- Create Customer table
CREATE TABLE IF NOT EXISTS "Customer" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "tenantId" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(20),
    "email" CITEXT,
    "creditLimit" NUMERIC(12, 2) NOT NULL DEFAULT 0,
    "currentDebt" NUMERIC(12, 2) NOT NULL DEFAULT 0,
    "status" "Customer_status" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- Index for tenant lookup (most common query pattern)
CREATE INDEX IF NOT EXISTS "Customer_tenantId_idx" ON "Customer"("tenantId");

-- Hash index on phone for fast lookups
CREATE INDEX IF NOT EXISTS "Customer_phone_idx" ON "Customer" USING HASH ("phone");

-- Partial index for active customers only
CREATE INDEX IF NOT EXISTS "Customer_active_tenant_name_idx"
    ON "Customer"("tenantId", "name")
    WHERE "status" = 'ACTIVE';

-- GIN index for full-text search on name
CREATE INDEX IF NOT EXISTS "Customer_name_gin_idx" ON "Customer" USING GIN ("name");


-- ============================================================================
-- Debt table with integrity constraints
-- ============================================================================
CREATE TABLE IF NOT EXISTS "Debt" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "customerId" UUID NOT NULL,
    "amount" NUMERIC(12, 2) NOT NULL,
    "status" "Debt_status" NOT NULL DEFAULT 'PENDING',
    "description" TEXT,
    "dueDate" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "settledAt" TIMESTAMPTZ,
    CONSTRAINT "Debt_pkey" PRIMARY KEY ("id")
);

-- Foreign key with cascade
ALTER TABLE "Debt" ADD CONSTRAINT IF NOT EXISTS "Debt_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE;

-- Indexes for debt management
CREATE INDEX IF NOT EXISTS "Debt_customerId_idx" ON "Debt"("customerId");
CREATE INDEX IF NOT EXISTS "Debt_status_idx" ON "Debt"("status");
CREATE INDEX IF NOT EXISTS "Debt_dueDate_idx" ON "Debt"("dueDate");
CREATE INDEX IF NOT EXISTS "Debt_createdAt_idx" ON "Debt"("createdAt");

-- Check constraint: amount must be positive
ALTER TABLE "Debt" ADD CONSTRAINT IF NOT EXISTS "Debt_amount_positive"
    CHECK ("amount" > 0);

-- Partial index for unpaid debts
CREATE INDEX IF NOT EXISTS "Debt_unpaid_idx" ON "Debt"("customerId", "status")
    WHERE "status" IN ('PENDING', 'OVERDUE');


-- ============================================================================
-- Payment table
-- ============================================================================
CREATE TABLE IF NOT EXISTS "Payment" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "customerId" UUID NOT NULL,
    "amount" NUMERIC(12, 2) NOT NULL,
    "method" "Payment_method" NOT NULL,
    "reference" VARCHAR(100),
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Payment" ADD CONSTRAINT IF NOT EXISTS "Payment_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE;

-- Indexes for payment queries
CREATE INDEX IF NOT EXISTS "Payment_customerId_idx" ON "Payment"("customerId");
CREATE INDEX IF NOT EXISTS "Payment_method_idx" ON "Payment"("method");
CREATE INDEX IF NOT EXISTS "Payment_createdAt_idx" ON "Payment"("createdAt");


-- ============================================================================
-- Event Store for Customer Events ( CQRS write model)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "EventStore" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "streamId" VARCHAR(255) NOT NULL,
    "eventType" VARCHAR(100) NOT NULL,
    "eventData" JSONB NOT NULL,
    "encryptedPayload" BYTEA, -- For sensitive event data
    "version" INTEGER NOT NULL DEFAULT 1,
    "tenantId" UUID NOT NULL,
    "occurredAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "EventStore_pkey" PRIMARY KEY ("id")
);

-- Prevent duplicate versions in the same stream
CREATE OR REPLACE UNIQUE INDEX IF NOT EXISTS "unique_stream_version"
    ON "EventStore"("streamId", "version");

-- Indexes for event replay
CREATE INDEX IF NOT EXISTS "EventStore_streamId_version_idx" ON "EventStore"("streamId", "version");
CREATE INDEX IF NOT EXISTS "EventStore_tenantId_streamId_idx" ON "EventStore"("tenantId", "streamId");
CREATE INDEX IF NOT EXISTS "EventStore_eventType_idx" ON "EventStore"("eventType");
CREATE INDEX IF NOT EXISTS "EventStore_occurredAt_idx" ON "EventStore"("occurredAt");

-- GIN indexes for JSONB queries
CREATE INDEX IF NOT EXISTS "EventStore_eventData_gin_idx" ON "EventStore" USING GIN ("eventData");


-- ============================================================================
-- Customer Projection (Read Model)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "CustomerProjection" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "customerId" UUID NOT NULL,
    "totalDebt" NUMERIC(12, 2) NOT NULL DEFAULT 0,
    "totalPayments" NUMERIC(12, 2) NOT NULL DEFAULT 0,
    "lastEventAt" TIMESTAMPTZ,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "CustomerProjection_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CustomerProjection_customerId_key" UNIQUE ("customerId")
);

-- Index for customer lookup
CREATE INDEX IF NOT EXISTS "CustomerProjection_customerId_idx" ON "CustomerProjection"("customerId");


-- ============================================================================
-- Business Logic: Debt <= Credit Limit Trigger
-- ============================================================================
CREATE OR REPLACE FUNCTION "check_debt_credit_limit"()
RETURNS TRIGGER AS $$
DECLARE
    credit_limit NUMERIC(12, 2);
    new_debt NUMERIC(12, 2);
BEGIN
    SELECT "creditLimit", "currentDebt" INTO credit_limit, new_debt
    FROM "Customer" WHERE "id" = NEW."customerId";

    IF new_debt > credit_limit THEN
        RAISE EXCEPTION 'Debt (%)$ exceeds credit limit (%)$ for customer %',
            new_debt, credit_limit, NEW."customerId'
        USING ERRCODE = 'integrity_constraint_violation';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- This trigger must be applied to both Debt and Payment tables
-- to maintain the invariant

-- ============================================================================
-- Update timestamps trigger
-- ============================================================================
CREATE OR REPLACE FUNCTION "update_updated_at_column"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."updatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "update_customer_updatedAt" ON "Customer";
CREATE TRIGGER "update_customer_updatedAt"
    BEFORE UPDATE ON "Customer"
    FOR EACH ROW EXECUTE FUNCTION "update_updated_at_column"();


-- ============================================================================
-- Row Level Security
-- ============================================================================
ALTER TABLE "Customer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Debt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EventStore" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomerProjection" ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies
CREATE POLICY IF NOT EXISTS "Customer_tenant_isolation" ON "Customer"
    USING (tenant_id = current_setting('app.tenant_id', true)::UUID);

CREATE POLICY IF NOT EXISTS "Debt_tenant_isolation" ON "Debt"
    USING (EXISTS (SELECT 1 FROM "Customer" WHERE "id" = "customerId"
                   AND "tenantId" = current_setting('app.tenant_id', true)::UUID));

CREATE POLICY IF NOT EXISTS "Payment_tenant_isolation" ON "Payment"
    USING (EXISTS (SELECT 1 FROM "Customer" WHERE "id" = "customerId"
                   AND "tenantId" = current_setting('app.tenant_id', true)::UUID));

CREATE POLICY IF NOT EXISTS "EventStore_tenant_isolation" ON "EventStore"
    USING (tenant_id = current_setting('app.tenant_id', true)::UUID);