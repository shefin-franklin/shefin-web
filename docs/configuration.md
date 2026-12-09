# Environment configuration

| Variable                                                         | Purpose                                                                                                             |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| NODE_ENV, PORT                                                   | Production uses HTTPS host-only cookies. Render supplies the listening port.                                        |
| MONGODB_URI                                                      | MongoDB replica-set connection string with a database name. Required.                                               |
| SESSION_SECRET                                                   | At least 32 random characters. Protects session digests, signed links and encrypted MFA material. Back up securely. |
| OTP_HASH_SECRET                                                  | Independent random OTP HMAC key, at least 32 characters.                                                            |
| PORTFOLIO_URL, BLOG_URL, AUTH_URL, ADMIN_URL                     | Exact browser origins. HTTPS is mandatory in production.                                                            |
| API_URL                                                          | Public Pages Functions binding with /api/v1 appended.                                                               |
| VITE_API_URL                                                     | Public client API base including /api/v1.                                                                           |
| VITE_PORTFOLIO_URL, VITE_BLOG_URL, VITE_AUTH_URL, VITE_ADMIN_URL | Public build-time navigation destinations.                                                                          |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Server-signed media uploads and authorized usage queries.                                                           |
| EMAIL_MODE                                                       | sandbox or production.                                                                                              |
| MAILTRAP_INBOX_ID                                                | Sandbox inbox identifier.                                                                                           |
| MAILTRAP_API_TOKEN, MAILTRAP_BULK_API_TOKEN                      | Transactional/sandbox and approved production bulk credentials.                                                     |
| MAIL_FROM_NAME, MAIL_FROM_ADDRESS, CONTACT_RECEIVER_EMAIL        | Branded sender and private destination for inbox notices.                                                           |
| TURNSTILE_SECRET_KEY, VITE_TURNSTILE_SITE_KEY                    | Backend verification secret and corresponding public widget key.                                                    |
| EMAIL_DAILY_LIMIT, EMAIL_MONTHLY_LIMIT                           | Positive integer application budgets, default 40/day and 900/month. Reduce to fit the account.                      |
| UPLOAD_DAILY_LIMIT                                               | Daily authorized upload requests, default 25.                                                                       |
| OTP_TTL_SECONDS, OTP_DAILY_LIMIT                                 | Code expiry (60–600 seconds, default 300) and daily requests per normalized email (default 20).                     |
| API_RATE_LIMIT                                                   | Requests per IP per ten-minute window, default 450. More restrictive route limits also apply.                       |
| TRUST_PROXY_HOPS                                                 | Verified reverse-proxy count, default 0.                                                                            |
| LOG_LEVEL                                                        | Pino severity threshold.                                                                                            |
| BOOTSTRAP_EMAIL                                                  | Verified email for the private bootstrap CLI.                                                                       |
| TEST_MONGODB_URI, CHROMIUM_PATH                                  | Isolated test replica set on loopback and optional local Chromium executable.                                       |
| AGE_RECIPIENT                                                    | Public age recipient for the encrypted backup script.                                                               |

Set REDIS_URL on every API instance to the same Redis database to share IP rate limits. Use a dedicated database per environment and a TLS connection (rediss://) for hosted Redis. Without this variable, limits are local to each process. Daily and monthly reservations are atomic MongoDB writes. CSRF protection uses preflight-required headers and exact origins, so a CSRF signing secret is unnecessary. Secrets belong in provider environment settings and a private backup, never in frontend-prefixed variables.

Set GITHUB_OAUTH_CLIENT_ID and GITHUB_OAUTH_CLIENT_SECRET on the API to enable GitHub sign-in. Register the OAuth application's callback URL as AUTH_URL followed by /github/callback, for example https://auth.shefin.dev/github/callback. Use a separate OAuth application for local development.
