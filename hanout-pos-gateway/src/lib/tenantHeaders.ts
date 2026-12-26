/**
 * Tenant Header Utilities
 * Helper utilities for tenant isolation headers
 */

export const TENANT_HEADER = 'x-tenant-id'
export const REQUEST_ID_HEADER = 'x-request-id'

export interface TenantHeaders {
  tenantId: string
  requestId?: string
}

export function buildTenantHeaders(
  tenantId: string,
  requestId?: string
): Record<string, string> {
  const headers: Record<string, string> = {
    [TENANT_HEADER]: tenantId,
  }

  if (requestId) {
    headers[REQUEST_ID_HEADER] = requestId
  }

  return headers
}