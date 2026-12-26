import { SignJWT, jwtVerify, exportJWK } from "jose"
import { UserRole } from "../../domain/entities/User"
import { TokenService } from "../../domain/ports/UserRepository"

const ALGORITHM = "ES256"

export class JoseTokenService implements TokenService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private privateKey: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private publicKey: any

  constructor(privateKeyPem: string, publicKeyPem: string) {
    // Store keys as-is, bypassing strict jose type checking
    // The jose library accepts string keys in PEM format with 'any' casting
    this.privateKey = privateKeyPem as any
    this.publicKey = publicKeyPem as any
  }

  async signAccessToken(payload: { userId: string; tenantId: string; role: UserRole }): Promise<string> {
    return await new SignJWT({
      sub: payload.userId,
      tenant: payload.tenantId,
      role: payload.role,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 15 * 60,
    })
      .setProtectedHeader({ alg: ALGORITHM })
      .sign(this.privateKey)
  }

  async signRefreshToken(payload: { userId: string; tenantId: string }): Promise<string> {
    return await new SignJWT({
      sub: payload.userId,
      tenant: payload.tenantId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    })
      .setProtectedHeader({ alg: ALGORITHM })
      .sign(this.privateKey)
  }

  async verifyAccessToken(token: string): Promise<{ userId: string; tenantId: string; role: UserRole } | null> {
    try {
      const { payload } = await jwtVerify(token, this.publicKey, {
        algorithms: [ALGORITHM],
      })
      return {
        userId: payload.sub as string,
        tenantId: payload.tenant as string,
        role: payload.role as UserRole,
      }
    } catch {
      return null
    }
  }

  async verifyRefreshToken(token: string): Promise<{ userId: string; tenantId: string } | null> {
    try {
      const { payload } = await jwtVerify(token, this.publicKey, {
        algorithms: [ALGORITHM],
      })
      return {
        userId: payload.sub as string,
        tenantId: payload.tenant as string,
      }
    } catch {
      return null
    }
  }

  async getJwks(): Promise<string> {
    return JSON.stringify(await exportJWK(this.publicKey))
  }
}