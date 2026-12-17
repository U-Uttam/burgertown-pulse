# Stage 1: Run Python ETL to build indexed SQLite DB from data.xlsx
FROM python:3.13-slim AS etl
WORKDIR /app
RUN pip install --no-cache-dir openpyxl
COPY data.xlsx ./data.xlsx
COPY scripts/etl.py ./scripts/etl.py
RUN python scripts/etl.py

# Stage 2: Build Next.js standalone app
FROM node:24-slim AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
COPY --from=etl /app/data/burgertown.db ./data/burgertown.db
RUN npm run build

# Stage 3: Minimal production runtime
FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=etl /app/data/burgertown.db ./data/burgertown.db

EXPOSE 3000
CMD ["node", "server.js"]
