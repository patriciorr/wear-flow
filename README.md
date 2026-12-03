# WearFlow

WearFlow is a work-in-progress portfolio clothing store. The catalog displays
seeded products and variants with search and filtering. Administration, image
uploads, shopping and distributed order processing are not implemented yet.
An administrator can sign in and create a product with one initial variant;
editing, additional variants and image management are not implemented yet.

## Requirements

- Node.js 22.12 or newer and npm
- Docker with Compose

## Local environment

Copy `.env.example` to `.env` and set `ADMIN_USERNAME` and `ADMIN_PASSWORD` to
strong local-only values to enable administrator sign-in at `/admin`. The
application starts without them, but login is disabled. Never commit `.env` or
reuse its credentials in production.

```sh
npm ci
npm run typecheck
npm run build
docker compose up --build
```

Open http://localhost:8080. The NestJS health endpoint is available at
http://localhost:8080/api/health and the catalog at `/api/products`. The API
uses PostgreSQL; the migration service initializes the catalog once and inserts
sample data. Product images are uploaded by administrators to an S3 bucket
(`S3_BUCKET`, created on startup if missing) provided locally by LocalStack,
pinned to `localstack/localstack:4.4.0`, and served by nginx under `/images/`.
Uploads accept PNG, JPEG or WebP files up to 2 MB, checked by content. In AWS,
leave `S3_ENDPOINT` unset and expose the bucket through a CDN instead of nginx.
Redis and Kafka are started for future features and are not yet used.

With the Compose environment running, run the catalog integration tests with:

```sh
npm run test:integration --workspace @wear-flow/api
```

### Tests

The administrator integration and browser tests expect the following **test
credentials**. Use these only in an isolated local environment, never for a
public deployment:

```sh
ADMIN_USERNAME=test-admin ADMIN_PASSWORD=test-password-123 docker compose -p wearflow-tests up --build -d web
npx playwright install chromium
npm run test:unit --workspace @wear-flow/api
npm run test:unit --workspace @wear-flow/web
npm run test:admin --workspace @wear-flow/api
npm run test:integration --workspace @wear-flow/web
npm run test:e2e --workspace @wear-flow/web
```

Jest runs backend unit and HTTP integration tests; Vitest runs frontend unit and
component integration tests; Playwright runs browser end-to-end tests. The browser test requires a
running application. The API and browser tests create products. The separate Compose project above
uses its own local database volume; do not run these tests against a database
whose contents you need to preserve, or against production. The application
rate-limits login attempts; restarting the test API resets its local limiter.

The local Compose configuration explicitly disables the `Secure` cookie flag
for HTTP on localhost. A public deployment must use HTTPS and secure cookies,
protect administrator credentials, and configure appropriate per-client login
rate limiting at the edge. The current in-process limiter is intended for a
single local application instance; it is not a distributed rate limiter.

The Compose configuration is for local development only. Its database password
is a public development-only value, and exposed ports listen on localhost.
PostgreSQL and Kafka data persist in Docker volumes. Stop the environment with
`docker compose down`; volumes are retained.

To run outside containers, first start PostgreSQL and the migration with
`docker compose up postgres migrate`, and set `DATABASE_URL` to
`postgres://wearflow:local-development-only@localhost:5432/wearflow`. Build
once with `npm run build`, then use `npm run dev:api` and `npm run dev:web` in
separate terminals. Vite proxies `/api` to port 3000. The API watch command runs
the compiled output; rebuild after changing its TypeScript source.

## Branching (Gitflow) and CI

- `main` holds released code. It only accepts pull requests from `develop`,
  enforced by the `require-develop` check and a repository ruleset; direct
  pushes, force pushes and deletion are blocked.
- `develop` is the integration branch where all changes are made; force pushes
  and deletion are blocked.
- A pull request into `main` can only merge when `require-develop`, `checks`
  (audit, typecheck, build, unit and component tests) and `stack-tests` (API
  integration and Playwright end-to-end tests against the Compose stack) pass.
- Dependabot opens weekly update PRs against `develop` for npm, Docker and
  GitHub Actions; security alerts and security updates are enabled.
- Commits follow Conventional Commits and are written in English.

## Planned capabilities

The store will include a catalog and admin panel, a distributed checkout saga,
human and AI chats, and an authorized MCP server. Payments will be simulated.
