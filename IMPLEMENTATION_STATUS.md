# Implementation and acceptance

## Local release checks

The implementation was built in the empty shefin-web repository. The local test environment uses an isolated MongoDB 8 replica set and Chromium. Every database test run creates a uniquely named database. Account and content fixtures exist only inside the test database.

| Check                            | Outcome                                                                                                              |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| TypeScript and ESLint            | Passed across the workspace                                                                                          |
| Unit, integration and edge tests | 27 passed                                                                                                            |
| Browser tests                    | 12 passed across desktop and mobile viewports                                                                        |
| Production builds                | Portfolio, blog, auth, admin and API built successfully                                                              |
| Production dependency audit      | No known advisories reported by pnpm at verification                                                                 |
| Visual inspection                | Portfolio rendered with the supplied biography, original configurable terrain illustration, education and navigation |
| Seed and migration               | Ran against a local replica set; initial content and indexes created                                                 |

## Acceptance criteria

| #     | Capability                                                  | Evidence and release dependency                                                                                                                                                                                                                              |
| ----- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1–2   | Independent frontends and one backend                       | Five build tasks. The browser suite runs four distinct frontend origins against a single API.                                                                                                                                                                |
| 3–4   | Registration, email delivery and secure OTP                 | Registration, hashing, purpose binding, cooldown, expiry, attempt limits and single-use concurrency tested. Mailtrap HTTPS requests use a provider double in tests. Live sender approval and inbox delivery require the owner’s account.                     |
| 5–6   | SSO, password reset and sessions                            | Browser tests sign in on identity, return to admin, publish and bookmark on the journal. Integration tests cover reset, idle expiry and revocation.                                                                                                          |
| 7     | Strong admin MFA                                            | Private bootstrap CLI, encrypted TOTP seed, replay protection, scoped permissions and recent-login checks. Tested MFA rejection and acceptance.                                                                                                              |
| 8–9   | Portfolio and blog management                               | Shared content administration, named profile/project fields, Markdown/Tiptap editor, revisions, durable working drafts and publication states. A privileged user publishes through the actual editor on desktop and mobile.                                  |
| 10    | Slug history and scheduling                                 | Database uniqueness, automatic collision handling, historical 301s, draft privacy and read-time scheduled visibility verified.                                                                                                                               |
| 11    | Cloudinary media                                            | Signed SDK path, upload authorization, input rejection and asset persistence tested. Live provider delivery and PDF settings require owner configuration.                                                                                                    |
| 12–13 | Interactions and contact                                    | Comments, moderation, unique bookmarks/reactions and validated inquiries persisted in MongoDB. Turnstile verified with a provider double.                                                                                                                    |
| 14    | Public SEO                                                  | Pages Functions generate metadata, structured data, server-visible text and response status. Edge tests cover escaping, redirects, missing content, protected previews and outages. Check deployed robots, canonical tags and sitemaps on the final domains. |
| 15–17 | Private content, app integration and central administration | Drafts stay private. Author reads/writes are owner-scoped. The registry, grants endpoint and reviewed backend module pattern support future apps. App isolation tested.                                                                                      |
| 18    | Responsive and accessible interfaces                        | Responsive navigation, form labels, keyboard focus, theme controls, reduced motion and error states implemented. Browser tests exercise 390px and 1440px viewports. Formal WCAG 2.2 AA conformance and assistive-technology review are pending.              |
| 19    | Free infrastructure                                         | Free-plan configurations, application-level budgets and quota-aware jobs supplied. Confirm the current limits and eligibility of each owner account before deployment.                                                                                       |
| 20    | Automated verification                                      | Commands and CI workflow are provided. Local outcomes appear above. The main branch triggers the hosted GitHub Actions workflow.                                                                                                                             |
| 21    | Installation and deployment documentation                   | README, environment reference, provider setup, identity/integration guide, editor guide, REST reference, diagrams, encrypted backup script and restore procedure included.                                                                                   |

## Boundaries and remaining work

- Live Atlas, Mailtrap, Cloudinary, Turnstile, Cloudflare Pages, Render and custom domains have not been provisioned or verified. No external credentials or owner résumé were supplied. Provider-controlled quotas, deliverability, DNS, TLS and actual charges remain deployment checks.
- The local encrypted recovery rehearsal restored three documents across two collections, including a unique index. Repeat the rehearsal with the owner’s Atlas database, backup key custody and access settings before launch.
- Common administrator views use bounded lists. Content browsing, the contact inbox and the admin account directory support pagination. Content, inbox and active-subscriber exports now cover all matching records. Database backups remain necessary for full recovery.
- Media replacement updates one selected content entry at a time. Its previous revision retains the original asset.
- Optional third-party OAuth, passwordless sign-in, category following and a distributed Redis rate-limit store are not configured. The supplied deployment targets a single API instance.
- The production editor is lazy-loaded. Its bundled editing libraries exceed Vite’s default 500 kB uncompressed chunk advisory.
