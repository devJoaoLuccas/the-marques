# API, worker e migração usam a mesma imagem, com comandos diferentes.
ARG NODE_IMAGE=node:24-alpine

FROM ${NODE_IMAGE} AS build
WORKDIR /repo
RUN npm install --global pnpm@12.31.0
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @marques/api
COPY apps/api apps/api
RUN pnpm --filter @marques/api run build \
  && pnpm --filter @marques/api deploy --prod --legacy /out

FROM ${NODE_IMAGE}
ENV NODE_ENV=production NODE_OPTIONS=--enable-source-maps PRISMA_DISABLE_TELEMETRY=1
WORKDIR /app
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/dist ./dist
COPY --from=build /out/assets ./assets
COPY --from=build /out/package.json /out/prisma.config.ts ./
COPY --from=build /out/migrations ./migrations
COPY --from=build /out/src/prisma ./src/prisma
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION}
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
