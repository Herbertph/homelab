# syntax=docker/dockerfile:1

# ---- deps: install every dependency once --------------------------------
FROM node:22-bookworm-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# ---- builder: generate the Prisma client and build Next.js -------------
FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

# ---- prisma-cli: isolated CLI used only to apply migrations ------------
FROM node:22-bookworm-slim AS prisma-cli
WORKDIR /prisma
RUN npm init -y > /dev/null && npm install --no-audit --no-fund --no-save prisma@6.19.3

# ---- runner: standalone server, non-root, SQLite on /app/data ----------
FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:/app/data/homeops.db

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs --create-home nextjs

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=prisma-cli /prisma/node_modules ./prisma-cli/node_modules

RUN mkdir -p /app/data && chown -R nextjs:nodejs /app/data

USER nextjs
EXPOSE 3000

CMD ["sh", "-c", "node prisma-cli/node_modules/prisma/build/index.js migrate deploy --schema /app/prisma/schema.prisma && node server.js"]
