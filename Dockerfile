FROM node:20-slim
WORKDIR /app

# OpenSSL нужен для Prisma schema engine
RUN apt-get update -y && apt-get install -y openssl curl && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .
RUN npx prisma generate

RUN mkdir -p /app/uploads

EXPOSE 3000
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && node src/server.js"]
