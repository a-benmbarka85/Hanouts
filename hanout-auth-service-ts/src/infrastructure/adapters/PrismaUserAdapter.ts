import { PrismaClient } from "@prisma/client"
import { UserRepository } from "../../domain/ports/UserRepository"
import { User, UserRole, UserStatus } from "../../domain/entities/User"

type RawUser = {
  id: string
  tenantId: string
  email: string
  passwordHash: string
  role: UserRole
  status: UserStatus
  lastLoginAt: Date | null
  failedLogins: number
  createdAt: Date
  updatedAt: Date
  lockedUntil: Date | null
  lockReason: string | null
  pinHash: string | null
  biometricEnabled: boolean
  biometricTemplate: string | null
  deviceFingerprint: string | null
}

type PrismaUserUpdate = {
  email: string
  passwordHash: string
  role: UserRole
  status: UserStatus
  tenantId: string
  lastLoginAt: Date | null
  failedLogins: number
  lockedUntil: Date | null
  lockReason: string | null
  pinHash: string | null
  biometricEnabled: boolean
  biometricTemplate: string | null
  deviceFingerprint: string | null
}

type PrismaUserCreate = {
  id: string
  email: string
  passwordHash: string
  role: UserRole
  status: UserStatus
  tenantId: string
  lastLoginAt: Date | null
  failedLogins: number
  lockedUntil: Date | null
  lockReason: string | null
  pinHash: string | null
  biometricEnabled: boolean
  biometricTemplate: string | null
  deviceFingerprint: string | null
}

export class PrismaUserAdapter implements UserRepository {
  constructor(private prisma: PrismaClient = new PrismaClient()) {}

  async findById(id: string, tenantId?: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: {
        id,
        ...(tenantId && { tenantId }),
      },
    })
    return user ? this.toDomain(user as unknown as RawUser) : null
  }

  async findByEmail(email: string, tenantId?: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: {
        email,
        ...(tenantId && { tenantId }),
      },
    })
    return user ? this.toDomain(user as unknown as RawUser) : null
  }

  async save(user: User): Promise<void> {
    const updateData: PrismaUserUpdate = {
      email: user.email,
      passwordHash: user.passwordHash,
      role: user.role as UserRole,
      status: user.status as UserStatus,
      tenantId: user.tenantId,
      lastLoginAt: user.lastLoginAt ?? null,
      failedLogins: user.failedLogins,
      lockedUntil: user.lockedUntil ?? null,
      lockReason: user.lockReason ?? null,
      pinHash: user.pinHash ?? null,
      biometricEnabled: user.biometricEnabled,
      biometricTemplate: user.biometricTemplate ?? null,
      deviceFingerprint: user.deviceFingerprint ?? null,
    }

    const createData: PrismaUserCreate = {
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      role: user.role as UserRole,
      status: user.status as UserStatus,
      tenantId: user.tenantId,
      lastLoginAt: user.lastLoginAt ?? null,
      failedLogins: user.failedLogins,
      lockedUntil: user.lockedUntil ?? null,
      lockReason: user.lockReason ?? null,
      pinHash: user.pinHash ?? null,
      biometricEnabled: user.biometricEnabled,
      biometricTemplate: user.biometricTemplate ?? null,
      deviceFingerprint: user.deviceFingerprint ?? null,
    }

    await this.prisma.user.upsert({
      where: { id: user.id },
      update: updateData,
      create: createData,
    })
  }

  async exists(id: string, tenantId?: string): Promise<boolean> {
    return !!await this.prisma.user.findUnique({
      where: {
        id,
        ...(tenantId && { tenantId }),
      },
    })
  }

  async existsByEmail(email: string, tenantId?: string): Promise<boolean> {
    return !!await this.prisma.user.findUnique({
      where: {
        email,
        ...(tenantId && { tenantId }),
      },
    })
  }

  async findActiveUsers(tenantId: string, limit = 100, offset = 0): Promise<User[]> {
    const users = await this.prisma.user.findMany({
      where: {
        tenantId,
        status: "ACTIVE",
      },
      take: limit,
      skip: offset,
    })
    return users.map((u) => this.toDomain(u as unknown as RawUser))
  }

  private toDomain(data: RawUser): User {
    return {
      id: data.id,
      tenantId: data.tenantId,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      status: data.status,
      lastLoginAt: data.lastLoginAt ?? null,
      failedLogins: data.failedLogins,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      lockedUntil: data.lockedUntil ?? null,
      lockReason: data.lockReason ?? null,
      pinHash: data.pinHash ?? null,
      biometricEnabled: data.biometricEnabled,
      biometricTemplate: data.biometricTemplate ?? null,
      deviceFingerprint: data.deviceFingerprint ?? null,
    }
  }
}