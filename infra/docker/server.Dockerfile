# syntax=docker/dockerfile:1
# One image for api/realtime/worker (different commands) plus a migrate target.
FROM node:26-bookworm-slim AS base

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@12.25.1

WORKDIR /app
ENV PNPM_HOME=/pnpm
ENV PATH=/pnpm:$PATH

FROM base AS deps
ENV PRISMA_SKIP_POSTINSTALL_GENERATE=true
ENV HUSKY=0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/games/package.json packages/games/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/db/prisma.config.ts packages/db/prisma.config.ts
COPY packages/db/prisma packages/db/prisma
COPY packages/i18n/package.json packages/i18n/package.json
COPY packages/markdown/package.json packages/markdown/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm --filter @netmekan/contracts build \
  && pnpm --filter @netmekan/i18n build \
  && pnpm --filter @netmekan/games build \
  && pnpm --filter @netmekan/markdown build \
  && pnpm --filter @netmekan/db build \
  && pnpm --filter @netmekan/server build \
  && pnpm --filter @netmekan/server deploy --prod --config.ignore-scripts=true /out

FROM build AS migrate
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "@netmekan/db", "migrate:deploy"]

FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out /app
EXPOSE 4000 4001
CMD ["node", "dist/main.api.js"]
