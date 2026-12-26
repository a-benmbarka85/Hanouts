import { z } from "zod"

const InsecureDevSecrets = new Set([
  "dev-secret-key-change-in-production",
  "default-secret-key-change-me",
  "changeme",
  "secret",
  "123456",
  "",
])

export const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().min(1).max(65535).default(8000),
  DATABASE_URL: z.string().url().refine((url) => !url.includes("localhost") || process.env.NODE_ENV !== "production", {
    message: "DATABASE_URL should not be localhost in production",
  }),
  REDIS_URL: z.string().url(),
  JWT_PRIVATE_KEY: z.string().refine((key) => !InsecureDevSecrets.has(key), {
    message: "JWT_PRIVATE_KEY contains insecure value",
  }),
  JWT_PUBLIC_KEY: z.string().refine((key) => !InsecureDevSecrets.has(key), {
    message: "JWT_PUBLIC_KEY contains insecure value",
  }),
  CORS_ORIGINS: z.string()
    .transform((s) => s.split(",").map((o) => o.trim()).filter(Boolean))
    .refine((origins) => origins.length > 0, {
      message: "CORS_ORIGINS must contain at least one origin",
    }),
  ACCESS_TOKEN_EXPIRY_MINUTES: z.coerce.number().default(15),
  REFRESH_TOKEN_EXPIRY_DAYS: z.coerce.number().default(7),
})

export type EnvConfig = z.infer<typeof EnvSchema>

let _settings: EnvConfig | null = null

export function getEnvConfig(): EnvConfig {
  if (_settings) return _settings

  const result = EnvSchema.safeParse(process.env)
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n")
    throw new Error(`Environment validation failed:\n${issues}`)
  }
  _settings = result.data
  return _settings
}

export interface EnvConfigValidated {
  NODE_ENV: "development" | "production" | "test"
  PORT: number
  DATABASE_URL: string
  REDIS_URL: string
  JWT_PRIVATE_KEY: string
  JWT_PUBLIC_KEY: string
  CORS_ORIGINS: string[]
  ACCESS_TOKEN_EXPIRY_MINUTES: number
  REFRESH_TOKEN_EXPIRY_DAYS: number
}