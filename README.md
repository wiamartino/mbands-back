## About

REST API for music bands: bands, albums, songs, members, events and countries,
with JWT authentication. Built with NestJS, TypeORM and PostgreSQL.

All routes are under `/v1`. Everything except `/v1/auth/*` and `/v1/health`
requires an `Authorization: Bearer <access_token>` header.

## Getting started

```bash
npm install
cp .env.example .env    # then set JWT_SECRET and DATABASE_URL
npm run migration:run
npm run start:dev
```

- API: `http://localhost:3000/v1`
- Swagger UI: `http://localhost:3000/api` (not served in production)

### With Docker Compose

Runs PostgreSQL and the API together. The API container applies pending
migrations on startup.

```bash
cp .env.example .env
docker compose up --build
```

Inside the stack the API reaches the database at host `db`; compose sets
`DATABASE_URL` for you from `DB_USERNAME`, `DB_PASSWORD` and `DB_NAME`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run start:dev` | Start with file watching |
| `npm run build` / `npm run start:prod` | Compile to `dist/` and run it |
| `npm test` | Unit tests |
| `npm run test:e2e` | End-to-end tests (needs PostgreSQL, see `.env.test`) |
| `npm run test:e2e:db` | Start the compose database, then run the e2e tests |
| `npm run test:cov` | Unit tests with coverage |
| `npm run lint` | ESLint (with `--fix`) |
| `npm run migration:run` | Apply pending migrations (ts-node) |
| `npm run migration:generate -- src/migrations/Name` | Generate a migration from entity changes |
| `npm run migration:revert` | Revert the last migration |
| `npm run seed` | Load sample data |
| `npm run certs:dev` | Create a self-signed certificate in `certs/` for local HTTPS |

## Database and migrations

The schema is managed by migrations in `src/migrations`; schema sync runs
only in tests. `InitialSchema` is a baseline generated from the entities. On
a database that was created earlier by schema sync it detects the existing
tables, does nothing, and is only recorded as run.

After changing an entity, generate a migration and commit it:

```bash
npm run migration:generate -- src/migrations/DescribeTheChange
```

Connection pool settings are described in
[docs/DATABASE_POOL_CONFIG.md](docs/DATABASE_POOL_CONFIG.md).

## Configuration

Validated at startup:

- `NODE_ENV`: `development` | `test` | `production`
- `PORT` (default `3000`)
- `JWT_SECRET` (required, at least 16 characters)
- `DATABASE_URL` (required, PostgreSQL connection string)
- `FRONTEND_URL`: origin allowed by CORS (default `http://localhost:4200`)

Optional:

- `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN` (default `15m`), `JWT_REFRESH_EXPIRES_IN` (default `7d`)
- `LOG_LEVEL` (default `debug` in development, `info` in production, `silent` in test)
- `THROTTLE_TTL` / `THROTTLE_LIMIT`: global rate limit (default 100 requests per 60 s)
- `BCRYPT_ROUNDS` (default `10`)
- `HTTPS_ENABLED`, `SSL_CERT_PATH`, `SSL_KEY_PATH`
- `DB_*` pool, retry and SSL settings

[.env.example](.env.example) lists every option with comments.

## Production

- `NODE_ENV=production` refuses to start unless `HTTPS_ENABLED=true` and the
  certificate and key files exist. Mount real certificates into the
  container at `/app/certs`; certificates are never committed or built into
  the image.
- The Docker image is multi-stage: it contains only compiled code and
  production dependencies, runs as a non-root user, applies migrations
  before starting, and has a health check on `/v1/health`.
- Swagger and detailed validation messages are disabled.

## Features

- Security: helmet, CORS, validation pipe that rejects unknown fields,
  global exception filter, JWT access and refresh tokens, rate limiting
  (stricter on login, register and refresh).
- Credentials: passwords hashed with bcrypt; refresh tokens stored as
  SHA-256 hashes; password and token hashes never appear in API responses.
- Concurrency: optimistic locking (version columns) on bands, albums and
  events; updates of a stale version return 409.
- Soft delete on every resource; deleting twice is safe.
- Logging: structured JSON logs (`nestjs-pino`); request bodies are logged
  with passwords and tokens redacted. See
  [docs/LOGGING_INTERCEPTOR.md](docs/LOGGING_INTERCEPTOR.md) and
  [docs/EXCEPTION_FILTER.md](docs/EXCEPTION_FILTER.md).
- Lists are paginated (`?page=&limit=`, max 100) and return only the direct
  parent relation; detail endpoints (`GET /v1/<resource>/:id`) return the
  full tree.
- Health: `GET /v1/health` checks the database connection.
- Performance tests: [docs/PERFORMANCE_TESTING.md](docs/PERFORMANCE_TESTING.md).
