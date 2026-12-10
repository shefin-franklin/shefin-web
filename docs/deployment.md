# Free-tier deployment

The intended recurring cost is ₹0 inside the selected free allowances, excluding domain registration and renewal. No provider accounts are created by this repository. Check terms, eligibility, region availability, email-sending approval, current quotas and overage behavior in each provider console before publishing. Leave paid upgrades disabled.

## Deployment architecture

```mermaid
flowchart TD
 DNS[Cloudflare DNS and TLS] --> WWW[www → Portfolio Pages]
 DNS --> BLOG[blog → Journal Pages]
 DNS --> AUTH[auth → Identity Pages]
 DNS --> ADMIN[admin → Admin Pages]
 DNS --> API[api → Render free web service]
 WWW --> API
 BLOG --> API
 AUTH --> API
 ADMIN --> API
 API --> DB[Atlas M0]
 API --> EMAIL[Mailtrap]
 API --> MEDIA[Cloudinary]
```

### Atlas

Create an M0 cluster and a database user restricted to readWrite for the chosen application database. In network access, authorize the current egress ranges shown by Render for the service and approved operator addresses. Copy the driver-generated SRV URI, specify the database path, URL-encode credentials, then set MONGODB_URI. Check actual M0 storage and throughput in the dashboard. Eight backend pool connections, pagination and TTL cleanup reduce pressure on shared capacity. Run the migration and seed against the selected database before launch.

### Mailtrap

For development create an Email Sandbox inbox. Configure EMAIL_MODE=sandbox, its inbox ID, API token and a permitted sender. Sandbox messages are available in that inbox. For production add the sender domain, copy Mailtrap’s actual verification records to DNS and complete sending approval. Configure the provider-supplied SPF and DKIM records and publish a DMARC policy suitable for the domain. Merge SPF mechanisms into the existing SPF record. Set EMAIL_MODE=production, MAIL_FROM_ADDRESS, MAIL_FROM_NAME, MAILTRAP_API_TOKEN and CONTACT_RECEIVER_EMAIL. Configure MAILTRAP_BULK_API_TOKEN only for an approved bulk stream. If bulk sending is unavailable on the account’s free plan, leave the stream disabled and review deferred jobs.

Set EMAIL_DAILY_LIMIT and EMAIL_MONTHLY_LIMIT below both provider limits. Three quarters of the application budget is reserved for account mail. The remainder is shared by other traffic. Sandbox and production tokens are separate. Check that a sandbox OTP arrives, then send a single authorized verification message using the verified production sender. Inspect delivery logs and the recipient inbox. Domain reputation and provider filtering affect final delivery. [Mailtrap integration reference](https://github.com/mailtrap/mailtrap-nodejs)

### Cloudinary and Turnstile

Create a free Cloudinary product environment. Store its cloud name, key and secret on the API. Disable unsigned presets and configure strict transformations and allowed formats as appropriate. Confirm public PDF delivery before attaching a résumé. The API signs uploads server-side, checks the file signature, limits files to 5 MiB and enforces the daily upload budget. Configure the monthly credit alerts available to the account. Shared Cloudinary credits may cover storage, transformations and bandwidth together. [Cloudinary plans](https://cloudinary.com/pricing)

Create a free Turnstile widget for the portfolio hostname. Put its public site key in the portfolio build and private secret in Render. Use Cloudflare’s documented test keys only for local development and automated provider rehearsals. Valid contact inquiries are persisted and enqueue confirmation and admin notification jobs. [Turnstile testing](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)

### Render

Create a single free Node web service from the monorepo using render.yaml. Keep its root at the repository root. Use the listed build and start commands and /api/v1/health. Set production HTTPS origins and all required API secrets. The API binds to Render’s supplied PORT. Check the proxy chain reaching Express before setting TRUST_PROXY_HOPS. A count of one is appropriate only when exactly one trusted hop can reach the service. An incorrect setting can group all visitors under a proxy address or allow forged client IPs.

Add api.shefin.dev as a custom domain. Copy the precise DNS target displayed by Render and wait for certificate verification. The service can sleep between visits. The first request may need a retry during startup. Scheduled article visibility is evaluated on read. Email jobs resume on actual requests, with bounded batches. Do not add artificial keep-alive traffic. [Render free service terms](https://render.com/docs/free)

### Cloudflare Pages

Create four separate Pages projects from the repository. Select the app-specific root below, Node 24 and pnpm 10.30.2. From each app root, build through the workspace lockfile. Configure the root installation if the hosting environment does not automatically discover the pnpm workspace.

| Root           | Build command                                     | Output | Domain           |
| -------------- | ------------------------------------------------- | ------ | ---------------- |
| apps/portfolio | pnpm --dir ../.. --filter @shefin/portfolio build | dist   | www.shefin.dev   |
| apps/blog      | pnpm --dir ../.. --filter @shefin/blog build      | dist   | blog.shefin.dev  |
| apps/auth      | pnpm --dir ../.. --filter @shefin/auth build      | dist   | auth.shefin.dev  |
| apps/admin     | pnpm --dir ../.. --filter @shefin/admin build     | dist   | admin.shefin.dev |

Set each VITE_* origin to its production HTTPS URL. Set VITE_API_URL and the public Pages Functions binding API_URL to https://api.shefin.dev/api/v1. Keep private API secrets out of all four Pages projects. Deploy the public functions directories with their respective projects. For CLI deployments, run Wrangler Pages deploy dist from the app root so it discovers functions and wrangler.toml. Inspect the deployment summary for the Functions bundle. The static-only private apps use SPA fallback and noindex headers.

Add each custom domain in Pages first. Use the exact Pages-generated target or the automatic DNS entry shown for that project. Enable end-to-end TLS with Full (strict) and HTTPS redirects. Configure an apex redirect rule from shefin.dev to https://www.shefin.dev preserving path and query. Create the apex DNS record using the supported Cloudflare redirect setup for your zone. Verify every subdomain’s certificate before enabling HSTS across subdomains. Use a short initial max-age and increase after verification.

Cloudflare’s published Free Pages table lists 500 builds per month, one concurrent build and a 20-minute build timeout. The four applications share the account allowance. Functions also use Workers request limits. Limit preview builds to relevant paths. Keep preview environments on separate test origins with their own API, secrets and database. Host setup and rate limits remain account-dependent. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

### Search and launch verification

Verify a domain property in Google Search Console using its generated TXT record. Submit https://www.shefin.dev/sitemap.xml and https://blog.shefin.dev/sitemap.xml. Each sitemap lists public entries directly through 1,000 posts or projects. Larger sites return a sitemap index linking numbered XML files on the same domain. The journal also exposes /rss.xml. Fetch a published article with JavaScript disabled and inspect its title, canonical URL, Open Graph tags, structured data and visible text. Rename it and verify the old path sends HTTP 301. Check a draft returns 404, a revoked preview expires, and admin/account responses carry noindex.

Before announcing the site, exercise registration, password reset, cross-subdomain login, admin MFA, one contact submission, one image upload, one publication and a subscribed email with owner-controlled test accounts. Review provider dashboards for actual usage and confirm billing remains on free plans.

### Vercel frontend routing

Create one Vercel project per frontend and set its Root Directory to the matching apps/portfolio, apps/blog, apps/auth or apps/admin directory. Each directory includes a vercel.json that serves the Vite shell for application routes after checking for static files. Redeploy after changing the root. Cloudflare Pages Functions for server-rendered SEO and feeds require a separate integration on Vercel.

The API enforces MFA by default. Set MFA_ENABLED=false on the API to allow single-factor sign-in across all accounts, including administrators. During startup seeding the TOTP key is then optional. Enroll newly seeded administrators in Account → Security before restoring MFA_ENABLED=true. Restoring enforcement requires a fresh MFA login for admin sessions created during the override.
