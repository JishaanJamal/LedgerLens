FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci || npm install

COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/firebase-applet-config.json ./firebase-applet-config.json
COPY --from=builder /app/README.md ./README.md
COPY --from=builder /app/CHANGELOG.md ./CHANGELOG.md
COPY --from=builder /app/ARCHITECTURE.md ./ARCHITECTURE.md
COPY --from=builder /app/DEPLOYMENT.md ./DEPLOYMENT.md
COPY --from=builder /app/INSTALL.md ./INSTALL.md
COPY --from=builder /app/ROLLBACK.md ./ROLLBACK.md
COPY --from=builder /app/CONTRIBUTING.md ./CONTRIBUTING.md
COPY --from=builder /app/security_spec.md ./security_spec.md
COPY --from=builder /app/scripts ./scripts

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1

CMD ["npx", "tsx", "server.ts"]
