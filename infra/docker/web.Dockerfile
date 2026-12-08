# syntax=docker/dockerfile:1
FROM node:26-bookworm-slim AS base

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@12.25.1

WORKDIR /app
ENV PNPM_HOME=/pnpm
ENV PATH=/pnpm:$PATH

FROM base AS deps
ENV PRISMA_SKIP_POSTINSTALL_GENERATE=true
ENV HUSKY=0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/games/package.json packages/games/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/i18n/package.json packages/i18n/package.json
COPY packages/markdown/package.json packages/markdown/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
ENV API_INTERNAL_URL=http://api:4000
ENV NEXT_PUBLIC_REALTIME_URL=http://localhost:8080
RUN pnpm --filter @netmekan/contracts build \
  && pnpm --filter @netmekan/i18n build \
  && pnpm --filter @netmekan/games build \
  && pnpm --filter @netmekan/web build

FROM base AS runtime
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
