# Shefin.dev maintainer handoff

## Start here

Work from the repository root. Fetch main and inspect git status before editing. The four React/Vite apps share one Express/MongoDB API. Portfolio content identifies Shefin Franklin as a first-year B.Tech CSE student at College of Engineering Trivandrum.

| Area                                       | Entry point                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------- |
| Portfolio, journal, identity, admin routes | apps/{portfolio,blog,auth,admin}/src/App.tsx                                    |
| Page shell, navigation and loading UI      | packages/ui/src/index.tsx, sidebar.tsx and style.css                            |
| API boot and router mounting               | apps/api/src/server.ts and app.ts                                               |
| Models, content defaults, privileged seed  | apps/api/src/models/models.ts and apps/api/src/services/{seed,startup-admin}.ts |
| Hosting                                    | render.yaml and each frontend’s vercel.json                                     |

The journal route table lives in `apps/blog/src/App.tsx`. In `apps/blog/src/pages`, edit `Browse.tsx` for searches and listings, `Article.tsx` for public posts and previews, `Library.tsx` for bookmarks and followed categories, and `Newsletter.tsx` for subscription forms.

## Run and verify

Use Node 24 and the pnpm version pinned in package.json. Install with pnpm install --frozen-lockfile, copy .env.example to .env, supply local secrets and start MongoDB with docker compose up -d --wait. Run pnpm migrate, pnpm seed and pnpm dev. See [README](README.md) for ports and environment setup.

Run pnpm typecheck, pnpm lint, pnpm test and pnpm build. For browser checks, install Chromium with pnpm exec playwright install chromium, then run pnpm test:e2e --workers=2. CHROMIUM_PATH can point to a local Chromium. The publishing test exercises the mobile workspace navigation. CI also runs Redis and encrypted recovery checks.

## Deployment and data

Render builds from the repository root. Use the build and start commands in [render.yaml](render.yaml). Each Vercel project uses its corresponding apps directory as root. Rebuild affected frontends after changing shared UI or VITE_ values. Vercel SPA fallbacks support refreshing nested routes. The public SEO functions in the repo target Cloudflare Pages.

For existing databases, run the matching migration before seeding. Content seeding inserts missing default entries by kind and slug alias and preserves matching entries. SEED_CONTENT_ON_START=true enables seeding on API startup. Disable it after seeding if editors want to permanently remove starter entries. The admin seed is separate and opt-in. Keep bootstrap credentials in private service settings and remove them after successful sign-in.

## Open verification

The Render Blueprint currently specifies MFA_ENABLED=false at the owner’s request. Confirm the actual setting before testing admin access. Enroll administrators before enabling MFA again. Live delivery requires production Mailtrap settings and a verified sender. Local test mailboxes exercise the application flow only.

Verify the live API at /api/v1/health, direct navigation and refresh on each Vercel project, sign-in, admin access and actual verification-email delivery. Record observed outcomes against [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). Provider credentials and live outcomes must come from the deployment owner. [Deployment guide](docs/deployment.md) · [Identity guide](docs/identity.md) · [Recovery procedure](docs/operations.md)
