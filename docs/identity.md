# Identity, SSO and security

## Authentication flow

```mermaid
sequenceDiagram
 participant App as Trusted frontend
 participant Auth as Identity frontend
 participant API as Central API
 participant DB as Atlas
 App->>API: GET auth/me with credentials
 API-->>App: 401
 App->>Auth: Login with app and optional next path
 Auth->>API: Password and optional authenticator code
 API->>DB: Verify hash, account state and TOTP counter
 API-->>Auth: HTTP-only host cookie
 Auth->>Auth: Validate destination origin
 Auth->>App: Return to requested path
 App->>API: Credentialed request with same API-host cookie
```

Keep browsers on the same registrable domain for production. The cookie is Secure, HttpOnly, SameSite=Lax, host-only and path /. No frontend reads a session token or stores one in localStorage. The database holds its HMAC. New sessions and their cookies expire seven days after sign-in. Completing email verification signs new readers in automatically. Sessions issued before this change retain their original expiry. Password changes and account changes revoke sessions. MFA replay protection atomically advances the last accepted time step. Administrators must supply TOTP at sign-in. Self-enrollment generates eight independently consumable recovery codes.

Built-in links use app names, such as `/login?app=admin` or `/register?app=blog&next=/archive`. Existing `returnTo` links continue to use approved origins.

Account operations require the identity origin. Administrative operations require the admin origin, an active privileged session with MFA and the permission for that endpoint. The backend derives permissions from the current user and role at request time. Assignment and origin registration additionally require authentication within five minutes. Bootstrap administrators can only be created from a local private terminal. The web API cannot demote, suspend or delete them.

The API requires an exact approved Origin and the custom X-Shefin-Request header on browser mutations. Browsers must preflight this header across origins. Only approved origins get credentialed CORS responses. Session credentials never appear in query strings. Preview tokens are a separate signed capability scoped to one post and 30 minutes.

## Email verification

```mermaid
sequenceDiagram
 participant User
 participant API
 participant DB
 participant Mailtrap
 User->>API: Request code for a purpose
 API->>DB: Reserve daily quota and replace challenge after cooldown
 API->>Mailtrap: Send random six-digit code
 User->>API: Submit code and address
 API->>DB: Atomically remove unexpired matching digest below attempt limit
 alt matched
 API-->>User: Complete the purpose-specific operation
 else invalid
 API->>DB: Increment failed attempts
 API-->>User: Invalid or expired code
 end
```

The digest covers email, purpose and code. Verify, recover and email-change purposes are separate. Codes expire in five minutes by default. A new code invalidates the previous code. Five failed attempts exhaust the challenge. The default resend cooldown is one minute. A per-address daily budget and route/IP limits constrain abuse. Keep OTP_HASH_SECRET independent of SESSION_SECRET. The latter also protects TOTP seeds with AES-GCM. Plan key migration before rotating it.

## Add a future application

```mermaid
flowchart LR
 O[Admin with recent MFA] --> R[Register HTTPS origin and app slug]
 R --> C[Exact CORS and return destination]
 R --> A[Assign user-scoped app permissions]
 A --> M[Review and implement API module]
 M --> F[Deploy frontend using shared client]
```

1. Deploy the frontend under a dedicated HTTPS subdomain of shefin.dev and verify control over the destination.
2. In Applications, save its short slug, name, exact origin and enabled state. Registration never installs runtime code.
3. Use the shared API client to fetch /auth/me, and the auth client to redirect to the identity app. A successful login revalidates returnTo against enabled application origins.
4. Read /apps/{slug}/me for that origin’s user ID and app-specific grants. Assignments support values such as notes:read and notes:edit under the matching app slug.
5. Add reviewed routes to the modular API before exposing app data. Validate the registered origin, namespace, grants and resource ownership in every handler. Update the explicit scope gate in app.ts and add isolation tests. A client-side menu is independent of authorization.
6. For a new admin module, add an allowlisted permission, route mapping, admin route and UI entry. Put its records under the registered app identifier. Test ordinary users, other app scopes, suspended users and stale sessions.

## Local HTTPS

For production-like rehearsals use five local names beneath a single test domain, e.g. www.shefin.test, blog.shefin.test, auth.shefin.test, admin.shefin.test and api.shefin.test. Map them to loopback. Terminate a locally trusted certificate in Caddy or another reverse proxy and forward to the corresponding development ports. Set exact HTTPS origins, VITE_API_URL and API_URL. Use a separate staging database, production cookie settings and sandbox email. Register local Vite hosts through server.allowedHosts if forwarding the original Host header. Ordinary localhost development uses a host-only development cookie over HTTP.

The built-in author role grants article creation and editing of its owner’s drafts and in-review posts. Author requests are filtered by owner on the server. Publication, bulk changes, other authors’ drafts and other content namespaces require broader permission. An editor has content and media access, a moderator has moderation access, and a custom role may combine the reviewed permission catalog.

## Additional sign-in methods

Verified users can select **Sign in by email code** on the identity app. Sign-in codes expire, are single-use and have a separate purpose from password-reset and verification codes. Accounts with MFA still need an authenticator or recovery code.

When GitHub OAuth is configured, sign in to Shefin.dev and open **Account → Security → Link GitHub account**. Confirm the current password and authorize GitHub. Subsequent sign-ins match GitHub’s numeric account ID. Users can unlink GitHub in Security. The API uses PKCE and a ten-minute browser-bound state cookie and discards the provider access token after reading the profile.

New sign-ins receive a signed HS256 JWT in the API’s HttpOnly cookie. Each request validates the token and checks its digest against a live session, including idle expiry, user status and authentication version. Active opaque cookies issued before the migration continue to work until revoked or expired.
