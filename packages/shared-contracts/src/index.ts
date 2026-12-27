// Auth schemas and types
export {
  UserRoleSchema,
  UserStatusSchema,
  LoginRequestSchema,
  LoginResponseSchema,
  PinRequestSchema,
  PinResponseSchema,
  BiometricRegisterRequestSchema,
  BiometricRegisterResponseSchema,
  RefreshTokenRequestSchema,
  RefreshTokenResponseSchema,
  LogoutRequestSchema,
  HealthResponseSchema,
  JWTPayloadSchema,
  LogoutResponseSchema,
} from "./auth.schema"

export type {
  UserRole,
  UserStatus,
  LoginRequest,
  LoginResponse,
  PinRequest,
  PinResponse,
  BiometricRegisterRequest,
  BiometricRegisterResponse,
  RefreshTokenRequest,
  RefreshTokenResponse,
  LogoutResponse,
  HealthResponse,
  JWTPayload,
} from "./auth.schema"

// Product schemas and types
export {
  ProductSchema,
  ProductBarcodeSchema,
  BarcodeParamsSchema,
  ProductQuerySchema,
  ProductSearchResponseSchema,
  TenantIdSchema,
} from "./product.schema"

export type {
  ProductProps,
  ProductData,
  ProductDataInput,
  ProductDTO,
  BarcodeParams,
  TenantId,
  ProductSearchResult,
} from "./product.schema"

// Error schemas and types
export {
  ERROR_CODES,
  ApiErrorSchema,
  UnauthorizedErrorSchema,
  ForbiddenErrorSchema,
  AccountLockedErrorSchema,
  ValidationErrorSchema,
  ProductNotFoundErrorSchema,
  TenantNotConfiguredErrorSchema,
} from "./errors.schema"

export type {
  ApiError,
  UnauthorizedError,
  ForbiddenError,
  AccountLockedError,
  ValidationError as BarcodeValidationError,
  ProductNotFoundError,
  TenantNotConfiguredError,
  ErrorCode,
} from "./errors.schema"