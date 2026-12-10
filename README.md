# Shefin.dev

A TypeScript MERN monorepo for Shefin Franklin’s portfolio, journal, account service and administration workspace. Four independently deployable React/Vite applications share one Express API and MongoDB database. The default profile contains only the owner information supplied in the brief.

## Run locally

Use Node 24, Corepack, pnpm 10.30.2 and Docker Compose, or an Atlas development replica set. Commands run from the repository root.

```sh
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
docker compose up -d --wait
```

Generate independent values for SESSION_SECRET and OTP_HASH_SECRET with two invocations of `openssl rand -hex 32`. Put them in the ignored root .env. Set the Mailtrap sandbox settings to exercise registration. Set Turnstile testing keys to exercise contact. Local frontend defaults already point to the five development ports. For overrides copy the corresponding app’s .env.example to .env.local.

```sh
pnpm migrate
pnpm seed
pnpm dev
```

| Service        | Development                  | Production            |
| -------------- | ---------------------------- | --------------------- |
| Portfolio      | http://localhost:5173        | www.shefin.dev        |
| Journal        | http://localhost:5174        | blog.shefin.dev       |
| Identity       | http://localhost:5175        | auth.shefin.dev       |
| Administration | http://localhost:5176        | admin.shefin.dev      |
| API            | http://localhost:5000/api/v1 | api.shefin.dev/api/v1 |

Open the portfolio, register at the identity application, retrieve the six-digit code from the configured sandbox and verify the account to sign in automatically. To administer the installation, set BOOTSTRAP_EMAIL to that verified account and run `pnpm bootstrap` in a private interactive terminal. Store the displayed secret in an authenticator and sign in again. Bootstrap revokes existing sessions. A later user can enroll their own authenticator before an administrator assigns a scoped role.

## Verify

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm audit --prod
```

The integration and browser suites use a disposable database with a random name on the local replica set at port 27018. TEST_MONGODB_URI accepts only loopback connections. The browser suite starts its own API and frontends on ports 5100 and 5273–5276. CHROMIUM_PATH can select an installed Chromium binary. Set TEST_REDIS_URL to a loopback Redis instance (for example redis://127.0.0.1:16379) to also verify shared rate limits and expiry. CI runs this check. Provider calls in integration tests are intercepted. No provider account is needed to run the suite.

## Repository map

| Path                              | Responsibility                                                              |
| --------------------------------- | --------------------------------------------------------------------------- |
| apps/portfolio, apps/blog         | Public applications and Cloudflare Pages Functions                          |
| apps/auth, apps/admin             | Account and authenticated editorial interfaces                              |
| apps/api                          | Models, versioned routes, jobs, permissions, integrations, bootstrap        |
| packages                          | UI, client SDKs, validation, types, SEO, brand defaults and email templates |
| infrastructure/scripts            | Index migrations, idempotent owner seed and encrypted backup                |
| render.yaml, apps/*/wrangler.toml | Deployment definitions                                                      |
| tests                             | Database integration, edge response and browser tests                       |

## Operator documentation

- [Maintainer handoff and migration notes](migration.md)

- [Architecture and data model](docs/architecture.md)
- [Authentication, SSO and access control](docs/identity.md)
- [Editor and administrator guide](docs/admin.md)
- [Deployment, providers and cost controls](docs/deployment.md)
- [Environment reference](docs/configuration.md)
- [Operations, backup and troubleshooting](docs/operations.md)
- [REST API guide](docs/api.md)
- [Acceptance checklist and remaining work](IMPLEMENTATION_STATUS.md)
