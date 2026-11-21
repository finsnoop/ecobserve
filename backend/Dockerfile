# Build stage
FROM node:20.18-alpine AS builder

WORKDIR /app

# Install dependencies exactly as locked
COPY package*.json ./
RUN npm ci

# Copy source and build
COPY . .
RUN npm run build

# Production stage
FROM node:20.18-alpine AS production

WORKDIR /app

# bash + netcat for wait-for-it, curl for the health check
RUN apk add --no-cache bash netcat-openbsd curl

# Production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Built files and SQL migrations
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/migrations/*.sql ./dist/migrations/

# Scripts
COPY scripts/ ./scripts/
RUN chmod +x ./scripts/*.sh

# Logs directory owned by the unprivileged user
RUN mkdir -p logs && chown -R node:node /app/logs

ENV NODE_ENV=production
ENV PORT=8035

# Run as the unprivileged "node" user that ships with the image
USER node

EXPOSE 8035

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -fsS "http://localhost:${PORT}/api/health" || exit 1

ENTRYPOINT ["./scripts/entrypoint.sh"]
