/**
 * Auth Service - React Native Client
 * Hanout POS Frontend
 */

import { z } from 'zod'
import AsyncStorage from '@react-native-async-storage/async-storage'

const ACCESS_TOKEN_KEY = '@hanout/access_token'
const REFRESH_TOKEN_KEY = '@hanout/refresh_token'
const USER_KEY = '@hanout/user'

const LoginResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    role: z.enum(['pos_user', 'manager', 'admin']),
    tenantId: z.string(),
  }),
})

export interface User {
  id: string
  email: string
  role: 'pos_user' | 'manager' | 'admin'
  tenantId: string
}

export interface AuthState {
  user: User | null
  accessToken: string | null
  isLoading: boolean
}

export class AuthService {
  private accessToken: string | null = null
  private refreshTokenValue: string | null = null
  private user: User | null = null

  constructor() {
    this.loadFromStorage()
  }

  private async loadFromStorage() {
    const [token, refresh, userData] = await Promise.all([
      AsyncStorage.getItem(ACCESS_TOKEN_KEY),
      AsyncStorage.getItem(REFRESH_TOKEN_KEY),
      AsyncStorage.getItem(USER_KEY),
    ])

    this.accessToken = token
    this.refreshTokenValue = refresh
    if (userData) {
      this.user = JSON.parse(userData)
    }
  }

  async login(email: string, password: string, tenantId: string): Promise<User> {
    try {
      const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, tenantId }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'LOGIN_FAILED')
      }

      const data = await response.json()
      const parsed = LoginResponseSchema.parse(data)

      this.accessToken = parsed.accessToken
      this.refreshTokenValue = parsed.refreshToken
      this.user = {
        id: parsed.user.id,
        email: parsed.user.email,
        role: parsed.user.role,
        tenantId: parsed.user.tenantId,
      }

      await Promise.all([
        AsyncStorage.setItem(ACCESS_TOKEN_KEY, parsed.accessToken),
        AsyncStorage.setItem(REFRESH_TOKEN_KEY, parsed.refreshToken),
        AsyncStorage.setItem(USER_KEY, JSON.stringify(this.user)),
      ])

      return this.user
    } catch (error) {
      throw error
    }
  }

  async logout() {
    this.accessToken = null
    this.refreshTokenValue = null
    this.user = null

    await Promise.all([
      AsyncStorage.removeItem(ACCESS_TOKEN_KEY),
      AsyncStorage.removeItem(REFRESH_TOKEN_KEY),
      AsyncStorage.removeItem(USER_KEY),
    ])
  }

  async refreshAccessToken(): Promise<string> {
    if (!this.refreshTokenValue) {
      throw new Error('NO_REFRESH_TOKEN')
    }

    try {
      const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Id': this.user?.tenantId || '',
        },
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error('REFRESH_FAILED')
      }

      const data = await response.json()
      this.accessToken = data.accessToken
      await AsyncStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken)

      return data.accessToken
    } catch (error) {
      await this.logout()
      throw error
    }
  }

  getAccessToken(): string | null {
    return this.accessToken
  }

  getUser(): User | null {
    return this.user
  }
}

export const authService = new AuthService()