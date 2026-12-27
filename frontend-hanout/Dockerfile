# Multi-stage build for Hanout POS Frontend
# Build stage
FROM node:20-alpine AS builder

# Install dependencies
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps && npm cache clean --force

# Install expo CLI
RUN npm install -g expo-cli

# Copy source files
COPY tsconfig.json ./
COPY babel.config.js ./
COPY app.json ./

# Copy assets if they exist
COPY assets ./assets

# Create a simple index.html for SPA fallback
RUN mkdir -p dist && \
    echo '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Hanout POS</title></head><body><div id="root"></div><script>console.log("Hanout POS Web - Mobile app placeholder")</script></body></html>' > dist/index.html

# Runtime stage with nginx
FROM nginx:alpine AS runtime

# Create nginx config
RUN mkdir -p /etc/nginx/conf.d && \
    echo 'server { listen 80; server_name localhost; root /usr/share/nginx/html; index index.html; location / { try_files $uri $uri/ =404; } }' > /etc/nginx/conf.d/default.conf

# Create html directory
RUN mkdir -p /usr/share/nginx/html

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost/ || exit 1

# Start nginx
CMD ["nginx", "-g", "daemon off;"]