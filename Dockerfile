# ---- Build stage: full dependencies, compile TypeScript ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build \
  # Keep only production dependencies for the runtime stage
  && npm prune --omit=dev

# ---- Runtime stage: production dependencies and compiled code only ----
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

# Run as an unprivileged user with a fixed ID (10001), so a mounted
# certificate key can be made readable to it; certs are mounted at runtime,
# never baked in
RUN addgroup -S -g 10001 appgroup && adduser -S -u 10001 -G appgroup appuser \
  && mkdir -p /app/certs && chown -R appuser:appgroup /app
USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "const p=process.env.PORT||3000,s=process.env.HTTPS_ENABLED==='true';require(s?'https':'http').get({host:'127.0.0.1',port:p,path:'/v1/health',rejectUnauthorized:false},r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

# Apply pending migrations, then start the API
CMD ["sh", "-c", "npm run migration:run:prod && node dist/main"]
