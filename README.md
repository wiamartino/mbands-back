## About

REST API for music bands: bands, albums, songs, members, events and countries,
with JWT authentication. Built with NestJS, TypeORM and PostgreSQL.

All routes are under `/v1`. Everything except register, login, refresh and
`/v1/health` requires an `Authorization: Bearer <access_token>` header.

## Roles

Each role includes everything the roles below it can do.

| Role | Can |
| --- | --- |
| `viewer` | Read all resources; read their own profile. New accounts get this role. |
| `editor` | Also create and update bands, albums, songs, members and events. |
| `admin` | Also delete any resource, create/update/delete countries, and manage users. |

Create the first admin from the command line (the user must exist):

```bash
npm run user:role -- <username> admin
# in the Docker image
docker compose exec app npm run user:role:prod -- <username> admin
```

After that, admins manage roles through the API. The last active admin
cannot be demoted or deactivated there (409).

## Account and user endpoints

| Endpoint | Who | What |
| --- | --- | --- |
| `POST /v1/auth/register` | anyone | Create an account (role `viewer`) |
| `POST /v1/auth/login` | anyone | Get an access and refresh token |
| `POST /v1/auth/refresh` | anyone | Exchange a refresh token for a new pair |
| `GET /v1/auth/me` | logged in | Current user, including `roles` |
| `POST /v1/auth/logout` | logged in | End all sessions: access and refresh tokens stop working at once |
| `PATCH /v1/auth/password` | logged in | `{ currentPassword, newPassword }`; ends other sessions and returns a new token pair |
| `GET /v1/users/:username` | self or admin | User profile |
| `GET /v1/users` | admin | List users (paginated) |
| `PUT /v1/users/:username/roles` | admin | `{ "roles": ["editor"] }` replaces the user's roles |
| `PATCH /v1/users/:username/status` | admin | `{ "isActive": false }` deactivates the account and ends its sessions |

Requests without a valid token return 401; requests from a user whose role
is too low return 403. Role changes and deactivation take effect on the
user's next request.

Usernames and emails are case-insensitive: `Alice` and `alice` are the same
account. They are stored in lower case. New usernames may contain only
letters, digits, `.`, `_` and `-`. Passwords are 8 to 72 bytes: bcrypt
ignores anything after byte 72, so longer ones are refused rather than
silently shortened.

Text fields are trimmed, and a required one that is blank after trimming
is rejected. Band and country names are unique regardless of case, among
records that aren't deleted.

Each login is a separate session, so a user can stay logged in on several
devices (up to 10; logging in on an 11th ends the oldest). A refresh token
works once: `/v1/auth/refresh` returns a new pair and only rotates that
device's session.

## Getting started

```bash
npm install
cp .env.example .env    # then set JWT_SECRET and DATABASE_URL
npm run migration:run
npm run start:dev
```

- API: `http://localhost:3000/v1`
- Swagger UI: `http://localhost:3000/api` (not served in production)
- Postman: import [postman_collection.json](postman_collection.json), set
  `password` in its variables to the admin's (from `npm run seed`), and run
  it. It logs in, saves the tokens, exercises every endpoint and deletes
  what it created.

### With Docker Compose

Runs PostgreSQL and the API together. The API container applies pending
migrations on startup. Containers that start together take turns (a database
lock), so running several is safe.

```bash
cp .env.example .env
docker compose up --build
```

Inside the stack the API reaches the database at host `db`; compose sets
`DATABASE_URL` for you from `DB_USERNAME`, `DB_PASSWORD` and `DB_NAME`.

Load sample data into the running stack:

```bash
docker compose exec app npm run seed:prod
```

Postgres creates its user and database only the first time the volume is
created. If you change `DB_USERNAME`, `DB_PASSWORD` or `DB_NAME` later,
logins fail with `password authentication failed`; recreate the volume with
`docker compose down -v` (this deletes the local data).

For local HTTPS in the stack, run `npm run certs:dev` first and set
`HTTPS_ENABLED=true`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run start:dev` | Start with file watching |
| `npm run build` / `npm run start:prod` | Compile to `dist/` and run it |
| `npm test` | Unit tests |
| `npm run test:e2e` | End-to-end tests against the database in `.env.test` (port 5433) |
| `npm run test:e2e:db` | Start a throwaway test database in Docker, run the e2e tests, remove it. Separate from the dev database |
| `npm run test:cov` | Unit tests with coverage |
| `npm run lint` | ESLint (with `--fix`) |
| `npm run migration:run` | Apply pending migrations (ts-node) |
| `npm run migration:run:prod` | The same from the compiled build, holding a lock so that only one process migrates at a time; the Docker image runs it on startup |
| `npm run migration:generate -- src/migrations/Name` | Generate a migration from entity changes |
| `npm run migration:revert` | Revert the last migration |
| `npm run seed` / `npm run seed:prod` | Load sample data (password from `SEED_PASSWORD`, or a random one that is printed); `seed:prod` runs the compiled script, e.g. in the container |
| `npm run user:role -- <username> <role...>` | Set a user's roles (`viewer`, `editor`, `admin`) |
| `npm run certs:dev` | Create a self-signed certificate in `certs/` for local HTTPS |

## Database and migrations

The schema is managed by migrations in `src/migrations`, everywhere: the
e2e tests also build their database by running them. `InitialSchema` is a baseline generated from the entities. On
a database that was created earlier by schema sync it detects the existing
tables, does nothing, and is only recorded as run.

After changing an entity, generate a migration and commit it:

```bash
npm run migration:generate -- src/migrations/DescribeTheChange
```

The `TimestampsWithTimeZone` migration converts existing timestamps on the
assumption that they were written in UTC, which is how the Docker image
runs. If the app ran with another `TZ` before it, those older values will
be off by that offset.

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

- `JWT_REFRESH_SECRET` (at least 16 characters), `JWT_ACCESS_EXPIRES_IN` (default `15m`), `JWT_REFRESH_EXPIRES_IN` (default `7d`). Lifetimes need a unit, e.g. `15m`, `7d`, `2 hours`; the app refuses to start with an invalid one
- `LOG_LEVEL` (default `debug` in development, `info` in production, `silent` in test)
- `THROTTLE_TTL` / `THROTTLE_LIMIT`: global rate limit (default 100 requests per 60 s)
- `BCRYPT_ROUNDS` (default `10`)
- `HTTPS_ENABLED`, `SSL_CERT_PATH`, `SSL_KEY_PATH`
- `TRUST_PROXY`: set only when running behind a reverse proxy (see Production)
- `DB_*` pool, retry and SSL settings

[.env.example](.env.example) lists every option with comments.

## Production

- HTTPS is required in production, in one of two ways:
  - **The app serves it:** `HTTPS_ENABLED=true` with the certificate and key
    files present. Mount real certificates into the container at
    `/app/certs`; certificates are never committed or built into the image.
    The app runs as user ID 10001, which must be able to read the key, for
    example `chown 10001 private-key.pem && chmod 400 private-key.pem`.
  - **A reverse proxy serves it** (nginx, a load balancer, a platform
    ingress): leave `HTTPS_ENABLED=false` and set `TRUST_PROXY` to the
    proxy, as a hop count (`1`) or addresses/subnets (`loopback`,
    `10.0.0.0/8`). Requests the proxy didn't receive over HTTPS get a 403,
    except `/v1/health`. Avoid `TRUST_PROXY=true`: it trusts any
    `X-Forwarded-For` a client sends.

  Without either, `NODE_ENV=production` refuses to start.
- `TRUST_PROXY` also makes the rate limits and request logs use the real
  client address. Without it, behind a proxy every client shares the
  proxy's address, and so one login limit.
- The Docker image is multi-stage: it contains only compiled code and
  production dependencies, runs as a non-root user, applies migrations
  before starting, and has a health check on `/v1/health`.
- Swagger is disabled. Validation errors still say which field is wrong
  and why, so clients can show it; other errors never expose internal
  details (unexpected ones return a generic 500).

## Features

- Security: helmet, CORS, validation pipe that rejects unknown fields,
  global exception filter, JWT access and refresh tokens, rate limiting
  (stricter on login, register and refresh).
- Credentials: passwords hashed with bcrypt; refresh tokens stored as
  SHA-256 hashes, one per device session; password and token hashes never
  appear in API responses. Logout, password change and deactivation end
  existing sessions immediately, not when the access token expires.
- Authorization: role-based (`viewer` < `editor` < `admin`), checked on
  every request against the current roles in the database.
- Concurrency: optimistic locking on bands, albums and events. Send the
  `version` you read with a `PATCH`; if the record changed since, the
  update returns 409 instead of overwriting the other change.
- Soft delete on every resource; `DELETE` returns 204 and deleting twice is
  safe. Deleting a band also deletes its members, albums, songs and events.
  Names of deleted bands and countries can be used again. A country still used by bands or
  events cannot be deleted (409); deactivate it instead.
- Updates (`PATCH`) change only the fields sent. `null` clears an optional
  field (for example a band's `website`, a member's `leaveDate`, or an
  event's `countryId`); for a required field it is a 400.
- Inactive countries (`PATCH /v1/countries/:id/deactivate`) are hidden from
  lists and searches but can still be read by ID or code, and reactivated
  with `PATCH /v1/countries/:id` and `{ "isActive": true }`. Their existing
  bands and events keep working and can be edited; new bands and events,
  or moving one into an inactive country, get a 400.
- Times: every timestamp is stored with its time zone and returned in UTC
  (`...Z`), whatever time zone the server runs in. An event `date` without
  an offset is read as UTC; a date alone means midnight UTC.
- Consistency: a song can only be on albums of its own band, and a member's
  `leaveDate` cannot be before their `joinDate` (400). Dates must exist
  (`2026-02-30` is rejected) and be written as `YYYY-MM-DD`, optionally with
  a time (`2027-06-01T20:00:00Z`).
- Logging: structured JSON logs (`nestjs-pino`); request bodies are logged
  with passwords and tokens redacted. See
  [docs/LOGGING_INTERCEPTOR.md](docs/LOGGING_INTERCEPTOR.md) and
  [docs/EXCEPTION_FILTER.md](docs/EXCEPTION_FILTER.md).
- Lists are paginated (`?page=&limit=`; a `limit` over 100 is a 400) and return only the direct
  parent relation; detail endpoints (`GET /v1/<resource>/:id`) return the
  full tree.
- Health: `GET /v1/health` checks the database connection.
- Performance tests: [docs/PERFORMANCE_TESTING.md](docs/PERFORMANCE_TESTING.md).
