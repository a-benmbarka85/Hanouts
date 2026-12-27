import { User } from "../entities/User"
import type { UserRole } from "@hanout/shared-contracts"
import { UserEvent } from "./EventStore"

export interface UserRepository {
  findById(id: string, tenantId?: string): Promise<User | null>
  findByEmail(email: string, tenantId?: string): Promise<User | null>
  save(user: User): Promise<void>
  exists(id: string, tenantId?: string): Promise<boolean>
  existsByEmail(email: string, tenantId?: string): Promise<boolean>
  findActiveUsers(tenantId: string, limit?: number, offset?: number): Promise<User[]>
}

export interface TokenService {
  signAccessToken(payload: { userId: string; tenantId: string; role: UserRole }): Promise<string>
  signRefreshToken(payload: { userId: string; tenantId: string }): Promise<string>
  verifyAccessToken(token: string): Promise<{ userId: string; tenantId: string; role: UserRole } | null>
  verifyRefreshToken(token: string): Promise<{ userId: string; tenantId: string } | null>
  getJwks(): Promise<{ keys: Array<{ kty: string; x: string; y: string; crv: string; kid: string; use: string; alg: string }> }>
}