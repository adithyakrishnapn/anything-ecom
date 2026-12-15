FROM node:24-alpine AS base
WORKDIR /app

FROM base AS deps
RUN corepack enable pnpm
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --prod --frozen-lockfile || pnpm install --prod

FROM base AS runner
ENV NODE_ENV=production
RUN addgroup -S baas && adduser -S baas -G baas
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY src ./src
COPY migrations ./migrations
COPY public ./public

RUN mkdir -p /data/local-storage && chown -R baas:baas /app /data/local-storage
USER baas

EXPOSE 8080 8081 8082
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-8080}/healthz || exit 1

CMD ["node", "src/index.ts"]
