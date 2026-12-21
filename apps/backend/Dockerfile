# syntax=docker/dockerfile:1

# Backend image. Build it from the repository root, which holds the pnpm
# workspace and its lockfile:
#
#   docker build -f apps/backend/Dockerfile -t payments-backend .
#
# Secrets are never baked in: every setting comes from the environment when
# the container starts (see apps/backend/.env.example).

ARG NODE_VERSION=24-alpine

# --- Build: installs every dependency, compiles, keeps only production ones ---
FROM node:${NODE_VERSION} AS build
WORKDIR /repo
RUN corepack enable

# Dependencies first, so this layer is reused while only the code changes.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/backend/package.json apps/backend/
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter backend

COPY apps/backend/ apps/backend/
RUN pnpm --filter backend build

# A standalone copy of the backend with its production dependencies only.
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm --filter backend deploy --prod --legacy /out

# --- Runtime: Node, the compiled code and production dependencies ---
FROM node:${NODE_VERSION} AS runtime

# npm, npx and corepack are not needed to run the app: removing them makes the
# image smaller and drops the vulnerabilities they bring.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

# Certificate authorities of Amazon RDS, so that the API verifies the
# database's certificate and host name (`sslmode=verify-full` with
# `sslrootcert` in DATABASE_URL; see infra/secrets.tf).
ADD --chmod=644 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem \
    /etc/ssl/certs/rds-global-bundle.pem

ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

COPY --from=build --chown=node:node /out/package.json ./
COPY --from=build --chown=node:node /out/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/apps/backend/dist ./dist

# The `node` user comes with the official image: the app never runs as root.
USER node
EXPOSE 3000

# Liveness only: /health never touches the database.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/health" || exit 1

# Node is PID 1 and receives SIGTERM directly; Nest closes connections on it.
CMD ["node", "dist/main.js"]
