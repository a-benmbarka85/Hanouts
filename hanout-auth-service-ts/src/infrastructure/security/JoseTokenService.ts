import { SignJWT, jwtVerify, exportJWK, importJWK } from "jose"
import type { UserRole } from "@hanout/shared-contracts"
import { TokenService } from "../../domain/ports/UserRepository"

const ALGORITHM = "ES256"

export class JoseTokenService implements TokenService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private privateKey: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private publicKey: any

  constructor(privateKeyJwk: string, publicKeyJwk: string) {
    const privJwk = JSON.parse(privateKeyJwk)
    const pubJwk = JSON.parse(publicKeyJwk)
    this.privateKey = importJWK(privJwk, ALGORITHM)
    this.publicKey = importJWK(pubJwk, ALGORITHM)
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
      .sign(await this.privateKey)
  }

  async signRefreshToken(payload: { userId: string; tenantId: string }): Promise<string> {
    return await new SignJWT({
      sub: payload.userId,
      tenant: payload.tenantId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    })
      .setProtectedHeader({ alg: ALGORITHM })
      .sign(await this.privateKey)
  }

  async verifyAccessToken(token: string): Promise<{ userId: string; tenantId: string; role: UserRole } | null> {
    try {
      const { payload } = await jwtVerify(token, await this.publicKey, {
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
      const { payload } = await jwtVerify(token, await this.publicKey, {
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

  async getJwks(): Promise<{ keys: Array<{ kty: string; x: string; y: string; crv: string; kid: string; use: string; alg: string }> }> {
    const jwk = await exportJWK(await this.publicKey)
    return {
      keys: [{
        ...jwk as { kty: string; x: string; y: string; crv: string },
        kid: 'hanout-key-1',
        use: 'sig',
        alg: 'ES256'
      }]
    }
  }
}