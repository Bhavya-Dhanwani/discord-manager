# building the dashboard
FROM node:22-alpine AS client
WORKDIR /app
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# building the server
FROM node:22-alpine AS server
WORKDIR /app
COPY server/package*.json ./
RUN npm ci
COPY server/ ./
RUN npm run build && npm prune --omit=dev

# running both from one small image
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
# ffmpeg for music and recording, fonts for rank cards
RUN apk add --no-cache ffmpeg ttf-dejavu
COPY --from=server /app/package.json ./
COPY --from=server /app/node_modules ./node_modules
COPY --from=server /app/dist ./dist
COPY --from=client /app/dist ./dist/public
USER node
EXPOSE 5000
CMD ["node", "dist/server.js"]
