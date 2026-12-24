FROM node:alpine

WORKDIR /app

COPY . .

RUN npm ci && npm run build

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
