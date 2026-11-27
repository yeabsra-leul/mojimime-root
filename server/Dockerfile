# Build from the REPO ROOT so ../shared is in the context:
#   docker build -f server/Dockerfile -t mojimime-server .
FROM node:22-alpine AS build
WORKDIR /app
COPY shared ./shared
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci
COPY server ./server
RUN cd server && npm run build && npm prune --omit=dev

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app/server
COPY --from=build /app/server/node_modules ./node_modules
COPY --from=build /app/server/dist ./dist
COPY server/package.json ./
USER node
EXPOSE 4000
# node (not npm) is PID 1 so SIGTERM reaches the process and the restart notice is sent
CMD ["node", "dist/index.js"]
