FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && mkdir -p /app/var && chown node:node /app/var
USER node
ENV NODE_ENV=production PORT=3000 DB_PATH=/app/var/twiggy.sqlite
EXPOSE 3000
CMD ["node","server/start.mjs"]
