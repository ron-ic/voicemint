FROM node:20-bookworm-slim

WORKDIR /app

# Build tools ensure better-sqlite3 compiles cleanly if a prebuild is unavailable
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json ./
RUN npm install --omit=dev

COPY src ./src
COPY public ./public

RUN mkdir -p /app/data

ENV PORT=3000
ENV DB_PATH=/app/data/expenses.db
ENV TZ=Asia/Kolkata

EXPOSE 3000

CMD ["npm", "start"]
