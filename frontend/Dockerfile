# =============================================================================
# Exposure-Check-OSINT — frontend (Next.js) production image
#
# Build:  docker build -t exposure-check-osint-frontend .
# Run:    docker run -p 3000:3000 -e API_BASE_URL=http://backend-host:8080 \
#           exposure-check-osint-frontend
# =============================================================================

# ---- deps: install once, cached while only source files change -------------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

# ---- builder: compile the standalone production server ---------------------
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# API_BASE_URL is only read at request time by next.config.js rewrites
# (server-side), so no build-time value is required here.
RUN npm run build

# ---- runner: minimal image, just the standalone server ---------------------
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

# API_BASE_URL (the Laravel backend's URL, e.g. http://app:80 on the Docker
# network, or https://api.yourdomain.com in a non-Docker deploy) is read at
# container start, so it's passed with `-e` / docker-compose, not baked in.
CMD ["node", "server.js"]
