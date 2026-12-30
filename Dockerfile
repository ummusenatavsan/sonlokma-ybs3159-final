FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY server ./server
COPY assets ./assets
RUN CRM_DATA_MODE=supabase npm run build

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/src/domain ./src/domain
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 CRM_DATA_MODE=supabase
USER node
EXPOSE 8080
CMD ["node", "server/start.mjs"]
