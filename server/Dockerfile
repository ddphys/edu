# The site built for a server, plus the server itself. Build context is the repository root.
FROM node:22-alpine AS build
WORKDIR /app
COPY . .
RUN npm ci && VITE_BACKEND=server npm run build && npm prune --omit=dev && npm ci --omit=dev --prefix server

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY --from=build /app/src src
COPY --from=build /app/scripts scripts
COPY --from=build /app/public/content public/content
COPY --from=build /app/server/package.json server/
COPY --from=build /app/server/node_modules server/node_modules
COPY --from=build /app/server/src server/src
COPY --from=build /app/server/shared server/shared
COPY --from=build /app/server/migrations server/migrations
USER node
EXPOSE 3000
CMD ["node", "server/src/index.js"]
