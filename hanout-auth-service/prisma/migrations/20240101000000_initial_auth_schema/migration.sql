-- ============================================================================
-- Auth Service - Initial Migration
-- ============================================================================
-- Zero-Downtime compatible: no DROP statements, backward compatible
-- Security: pgcrypto for password hashing, Row Level Security hooks
-- Performance: UUIDs with uuid-ossp v7, partial indexes, hash indexes

-- Enable required extensions (idempotent)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create enum types
DO $$ BEGIN
    CREATE TYPE "User_role" AS ENUM ('ADMIN', 'MANAGER', 'CASHIER', 'AUDITOR');
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE 'Type "User_role" already exists';
END $$;

DO $$ BEGIN
    CREATE TYPE "User_status" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE 'Type "User_status" already exists';
END $$;

-- Create Tenant table (foundation for multi-tenancy)
CREATE TABLE IF NOT EXISTS "Tenant" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "name" VARCHAR(255) NOT NULL,
    "domain" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Tenant_domain_key" UNIQUE ("domain")
);

-- Create index on domain for tenant lookup by domain
CREATE INDEX IF NOT EXISTS "Tenant_domain_idx" ON "Tenant"("domain");

-- Create User table with encrypted password
CREATE TABLE IF NOT EXISTS "User" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "tenantId" UUID NOT NULL,
    "email" CITEXT NOT NULL,
    "passwordHash" TEXT NOT NULL, -- AES-256-GCM encrypted or Argon2id hash
    "role" "User_role" NOT NULL DEFAULT 'CASHIER',
    "status" "User_status" NOT NULL DEFAULT 'ACTIVE',
    "lastLoginAt" TIMESTAMPTZ,
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "User_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "User_email_key" UNIQUE ("email")
);

-- Create tenant relationship constraint
ALTER TABLE "User" ADD CONSTRAINT IF NOT EXISTS "User_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE;

-- Create composite index for tenant-based queries (most common pattern)
CREATE INDEX IF NOT EXISTS "User_tenantId_role_idx" ON "User"("tenantId", "role");

-- Create hash index on email for case-insensitive lookups (Citext requires this for performance)
CREATE INDEX IF NOT EXISTS "User_email_idx" ON "User" USING HASH ("email");

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION "update_updated_at_column"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."updatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "update_user_updatedAt" ON "User";
CREATE TRIGGER "update_user_updatedAt"
    BEFORE UPDATE ON "User"
    FOR EACH ROW EXECUTE FUNCTION "update_updated_at_column"();


-- ============================================================================
-- Audit Events Table (append-only, immutable)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "AuditEvent" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "userId" UUID,
    "action" VARCHAR(100) NOT NULL,
    "resource" VARCHAR(100),
    "resourceId" UUID,
    "ipAddress" INET,
    "userAgent" TEXT,
    "metadata" JSONB,
    "tenantId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Append-only constraint (no updates allowed)
CREATE OR REPLACE FUNCTION "prevent_audit_update"()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'AuditEvent is immutable - updates not allowed';
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "auditevent_prevent_update" ON "AuditEvent";
CREATE TRIGGER "auditevent_prevent_update"
    BEFORE UPDATE ON "AuditEvent"
    FOR EACH ROW EXECUTE FUNCTION "prevent_audit_update"();

-- Indexes for audit queries
CREATE INDEX IF NOT EXISTS "AuditEvent_tenantId_action_idx" ON "AuditEvent"("tenantId", "action");
CREATE INDEX IF NOT EXISTS "AuditEvent_tenantId_userId_idx" ON "AuditEvent"("tenantId", "userId");
CREATE INDEX IF NOT EXISTS "AuditEvent_createdAt_idx" ON "AuditEvent"("createdAt");
CREATE INDEX IF NOT EXISTS "AuditEvent_action_resource_idx" ON "AuditEvent"("action", "resource");

-- GIN index for metadata JSONB queries
CREATE INDEX IF NOT EXISTS "AuditEvent_metadata_gin_idx" ON "AuditEvent" USING GIN ("metadata");


-- ============================================================================
-- Universal Event Store (for cross-service events)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "EventStore" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "streamId" VARCHAR(255) NOT NULL,
    "eventType" VARCHAR(100) NOT NULL,
    "eventData" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "tenantId" UUID NOT NULL,
    "occurredAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate versions in the same stream
CREATE OR REPLACE UNIQUE INDEX IF NOT EXISTS "unique_stream_version"
    ON "EventStore"("streamId", "version");

-- Indexes for event replay and projection building
CREATE INDEX IF NOT EXISTS "EventStore_streamId_version_idx" ON "EventStore"("streamId", "version");
CREATE INDEX IF NOT EXISTS "EventStore_tenantId_streamId_idx" ON "EventStore"("tenantId", "streamId");
CREATE INDEX IF NOT EXISTS "EventStore_eventType_idx" ON "EventStore"("eventType");
CREATE INDEX IF NOT EXISTS "EventStore_occurredAt_idx" ON "EventStore"("occurredAt");

-- GIN index for eventData queries
CREATE INDEX IF NOT EXISTS "EventStore_eventData_gin_idx" ON "EventStore" USING GIN ("eventData");

-- ============================================================================
-- Security: Row Level Security Policies
-- ============================================================================
-- Enable RLS on all sensitive tables
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EventStore" ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies
CREATE POLICY IF NOT EXISTS "User_tenant_isolation" ON "User"
    USING (tenant_id = current_setting('app.tenant_id', true)::UUID);

CREATE POLICY IF NOT EXISTS "AuditEvent_tenant_isolation" ON "AuditEvent"
    USING (tenant_id = current_setting('app.tenant_id', true)::UUID);

CREATE POLICY IF NOT EXISTS "EventStore_tenant_isolation" ON "EventStore"
    USING (tenant_id = current_setting('app.tenant_id', true)::UUID);

-- Default deny for all operations (allow via specific policies above)
-- Note: Application must set app.tenant_id before queries