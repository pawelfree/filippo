FROM node:24-bookworm-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY prisma/postgres ./prisma/postgres
RUN npm ci && npm run db:generate

COPY tsconfig*.json ./
COPY src ./src
COPY public ./public
COPY scripts ./scripts
COPY .ai/docs ./.ai/docs
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "dist/main.js"]
