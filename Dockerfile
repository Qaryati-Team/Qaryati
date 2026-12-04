FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig*.json ./
COPY src ./src
RUN npm run build

FROM build AS coursework
COPY demo ./demo
USER node
CMD ["node", "-r", "ts-node/register", "demo/main.ts", "serve"]

FROM postgres:18-bookworm AS coursework-database
COPY --chmod=755 demo/init-db.sh /docker-entrypoint-initdb.d/10-coursework.sh

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
