# Multi-stage build for POS Gateway

# Build stage
FROM node:20-alpine AS builder

# Install dependencies (including dev for build)
WORKDIR /app
COPY hanout-pos-gateway/package*.json ./
COPY packages/hanout-shared-contracts-1.0.0.tgz ./
RUN npm install --legacy-peer-deps && npm cache clean --force

# Install OpenSSL for Prisma (required for native Prisma engine)
RUN apk add --no-cache openssl curl build-base python3 py3-pip

# Copy source files
COPY hanout-pos-gateway/tsconfig.json ./tsconfig.json
COPY hanout-pos-gateway/src/ ./src/

# Build TypeScript
RUN npm run build

# Runtime stage
FROM node:20-alpine AS runtime

# Install OpenSSL for Prisma at runtime
RUN apk add --no-cache openssl

# Install runtime dependencies only (production)
WORKDIR /app
COPY hanout-pos-gateway/package*.json ./
COPY packages/hanout-shared-contracts-1.0.0.tgz ./
RUN npm install --legacy-peer-deps --omit-dev && npm cache clean --force

# Copy built application from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/node_modules ./node_modules

# Environment
ENV NODE_ENV=production

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:7000/health', (res) => process.exit(res.statusCode === 200 ? 0 : 1))"

# Start server
CMD ["node", "dist/index.js"]