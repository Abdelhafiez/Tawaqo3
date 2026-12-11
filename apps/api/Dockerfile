# NestJS API + jobs. Build from the repo root:
#   docker build -f apps/api/Dockerfile .
# Official Node image (the Ubuntu distro Node crashes in GC). Multi-arch, so it builds on Oracle's ARM VMs.
FROM node:22-slim AS build
WORKDIR /app
RUN npm install -g pnpm@9.15.0
COPY . .
RUN pnpm install --frozen-lockfile --filter "api..." \
 && pnpm --filter "api..." build

# Runs database migrations (needs tsx from devDependencies): docker compose run --rm migrate
FROM build AS migrate
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "@tawaqo3/db", "db:migrate"]

# Production dependencies only, then a slim runtime image
FROM build AS prune
RUN rm -rf node_modules apps/*/node_modules packages/*/node_modules \
 && pnpm install --frozen-lockfile --prod --filter "api..."

FROM node:22-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prune --chown=node:node /app ./
USER node
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["node", "dist/main.js"]
