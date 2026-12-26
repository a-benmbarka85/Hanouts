/**
 * Port Interface - User Repository
 * Hexagonal Architecture: Domain-Driven Design
 */

export interface UserRepository {
  findById(id: string, tenantId?: string): Promise<User | null>
  findByEmail(email: string, tenantId?: string): Promise<User | null>
  findByPhone(phone: string, tenantId?: string): Promise<User | null>
  save(user: User): Promise<void>
  exists(id: string, tenantId?: string): Promise<boolean>
  existsByEmail(email: string, tenantId?: string): Promise<boolean>
}

export interface JwtService {
  generateAccessToken(payload: { userId: string; tenantId: string; role: UserRole }): string
  generateRefreshToken(payload: { userId: string; tenantId: string }): string
  verifyAccessToken(token: string): { userId: string; tenantId: string; role: UserRole } | null
  verifyRefreshToken(token: string): { userId: string; tenantId: string } | null
}