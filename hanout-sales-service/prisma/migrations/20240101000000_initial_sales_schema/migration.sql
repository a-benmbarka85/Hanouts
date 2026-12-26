-- ============================================================================
-- Sales Service - Initial Migration
-- ============================================================================
-- Zero-Downtime: No destructive changes, backward compatible
-- Security: Multi-tenant via tenant_id, ACID transactions
-- Performance: UUIDs v7, partial indexes, check constraints

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create enum types
DO $$ BEGIN
    CREATE TYPE "Sale_status" AS ENUM ('OPEN', 'PENDING', 'COMPLETED', 'CANCELED', 'REFUNDED');
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE 'Type "Sale_status" already exists';
END $$;

DO $$ BEGIN
    CREATE TYPE "Payment_method" AS ENUM ('CASH', 'CARD', 'MOBILE', 'BANK_TRANSFER');
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE 'Type "Payment_method" already exists';
END $$;

DO $$ BEGIN
    CREATE TYPE "Session_status" AS ENUM ('OPEN', 'CLOSED', 'DISPUTED');
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE 'Type "Session_status" already exists';
END $$;

-- Create Sale table (aggregate root)
CREATE TABLE IF NOT EXISTS "Sale" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "tenantId" UUID NOT NULL,
    "cashierId" UUID NOT NULL,
    "totalAmount" NUMERIC(12, 2) NOT NULL DEFAULT 0,
    "status" "Sale_status" NOT NULL DEFAULT 'OPEN',
    "paymentMethod" "Payment_method",
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "completedAt" TIMESTAMPTZ,
    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

-- Composite index for tenant + status queries (most common POS patterns)
CREATE INDEX IF NOT EXISTS "Sale_tenantId_status_idx" ON "Sale"("tenantId", "status");

-- Index by cashier
CREATE INDEX IF NOT EXISTS "Sale_cashierId_idx" ON "Sale"("cashierId");

-- Index by creation date (for daily reports)
CREATE INDEX IF NOT EXISTS "Sale_createdAt_idx" ON "Sale"("createdAt");

-- Partial index for open sales only
CREATE INDEX IF NOT EXISTS "Sale_open_tenant_idx" ON "Sale"("tenantId", "id")
    WHERE "status" = 'OPEN';

-- Check constraint: total amount non-negative
ALTER TABLE "Sale" ADD CONSTRAINT IF NOT EXISTS "Sale_total_positive"
    CHECK ("totalAmount" >= 0);


-- ============================================================================
-- Sale Items table
-- ============================================================================
CREATE TABLE IF NOT EXISTS "SaleItem" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "saleId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "price" NUMERIC(12, 2) NOT NULL,
    "totalPrice" NUMERIC(12, 2) NOT NULL, -- quantity * price
    CONSTRAINT "SaleItem_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "SaleItem" ADD CONSTRAINT IF NOT EXISTS "SaleItem_saleId_fkey"
    FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE;

-- Indexes
CREATE INDEX IF NOT EXISTS "SaleItem_saleId_idx" ON "SaleItem"("saleId");
CREATE INDEX IF NOT EXISTS "SaleItem_productId_idx" ON "SaleItem"("productId");

-- Check constraints
ALTER TABLE "SaleItem" ADD CONSTRAINT IF NOT EXISTS "SaleItem_quantity_positive"
    CHECK ("quantity" > 0);

ALTER TABLE "SaleItem" ADD CONSTRAINT IF NOT EXISTS "SaleItem_totalPrice_check"
    CHECK ("totalPrice" = "quantity" * "price");


-- ============================================================================
-- Cash Sessions table (financial tracking)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "CashSession" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "tenantId" UUID NOT NULL,
    "cashierId" UUID NOT NULL,
    "startTime" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "endTime" TIMESTAMPTZ,
    "expectedCount" NUMERIC(12, 2) NOT NULL DEFAULT 0,
    "actualCount" NUMERIC(12, 2) NOT NULL DEFAULT 0,
    "status" "Session_status" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "closedAt" TIMESTAMPTZ,
    CONSTRAINT "CashSession_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE INDEX IF NOT EXISTS "CashSession_tenantId_status_idx" ON "CashSession"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "CashSession_cashierId_idx" ON "CashSession"("cashierId");
CREATE INDEX IF NOT EXISTS "CashSession_startTime_idx" ON "CashSession"("startTime");
CREATE INDEX IF NOT EXISTS "CashSession_endTime_idx" ON "CashSession"("endTime");

-- Partial index for open sessions
CREATE INDEX IF NOT EXISTS "CashSession_open_idx" ON "CashSession"("tenantId", "cashierId")
    WHERE "status" = 'OPEN';

-- Check constraint: time validation
ALTER TABLE "CashSession" ADD CONSTRAINT IF NOT EXISTS "CashSession_end_after_start"
    CHECK ("endTime" IS NULL OR "endTime" >= "startTime");


-- ============================================================================
-- Event Store for Sales Events (CQRS write model)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "EventStore" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "streamId" VARCHAR(255) NOT NULL,
    "eventType" VARCHAR(100) NOT NULL,
    "eventData" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "tenantId" UUID NOT NULL,
    "occurredAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "EventStore_pkey" PRIMARY KEY ("id")
);

-- Prevent duplicate versions
CREATE OR REPLACE UNIQUE INDEX IF NOT EXISTS "unique_stream_version"
    ON "EventStore"("streamId", "version");

-- Indexes
CREATE INDEX IF NOT EXISTS "EventStore_streamId_version_idx" ON "EventStore"("streamId", "version");
CREATE INDEX IF NOT EXISTS "EventStore_tenantId_streamId_idx" ON "EventStore"("tenantId", "streamId");
CREATE INDEX IF NOT EXISTS "EventStore_eventType_idx" ON "EventStore"("eventType");
CREATE INDEX IF NOT EXISTS "EventStore_occurredAt_idx" ON "EventStore"("occurredAt");

-- GIN index for eventData
CREATE INDEX IF NOT EXISTS "EventStore_eventData_gin_idx" ON "EventStore" USING GIN ("eventData");


-- ============================================================================
-- Sale Projections (Read Model for reporting)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "SaleProjection" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "saleId" UUID NOT NULL UNIQUE,
    "totalItems" INTEGER NOT NULL DEFAULT 0,
    "totalAmount" NUMERIC(12, 2) NOT NULL DEFAULT 0,
    "status" "Sale_status" NOT NULL DEFAULT 'OPEN',
    "cashierId" UUID NOT NULL,
    "customerId" UUID,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "SaleProjection_pkey" PRIMARY KEY ("id")
);

-- Index for cashier sales lookup
CREATE INDEX IF NOT EXISTS "SaleProjection_cashierId_idx" ON "SaleProjection"("cashierId");


-- ============================================================================
-- Trigger Functions
-- ============================================================================
CREATE OR REPLACE FUNCTION "update_updated_at_column"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."updatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- Update timestamps trigger for CashSession
-- ============================================================================
DROP TRIGGER IF EXISTS "update_cashsession_updatedAt" ON "CashSession";
CREATE TRIGGER "update_cashsession_updatedAt"
    BEFORE UPDATE ON "CashSession"
    FOR EACH ROW EXECUTE FUNCTION "update_updated_at_column"();


-- ============================================================================
-- Row Level Security
-- ============================================================================
ALTER TABLE "Sale" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SaleItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CashSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EventStore" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SaleProjection" ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies
CREATE POLICY IF NOT EXISTS "Sale_tenant_isolation" ON "Sale"
    USING (tenant_id = current_setting('app.tenant_id', true)::UUID);

CREATE POLICY IF NOT EXISTS "SaleItem_tenant_isolation" ON "SaleItem"
    USING (EXISTS (SELECT 1 FROM "Sale" WHERE "id" = "saleId"
                   AND "tenantId" = current_setting('app.tenant_id', true)::UUID));

CREATE POLICY IF NOT EXISTS "CashSession_tenant_isolation" ON "CashSession"
    USING (tenant_id = current_setting('app.tenant_id', true)::UUID);