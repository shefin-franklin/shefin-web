# Architecture decisions

Use four Vite entries sharing UI and a typed client. One Express process owns the Atlas connection and all authorization. Keep session tokens in an API-host-only cookie. Restrict credentialed browser calls by exact origin, operation scope and a custom request header. Use signed JWT cookies with unique session IDs and a server-side session digest, purpose-bound code digests and TOTP for administrators. Resolve scheduled visibility at read time. Reserve historical slugs on their original document with a unique multikey index. Store external assets in Cloudinary. Keep credentials in the API environment.

## Runtime

```mermaid
flowchart LR
  P[Portfolio] --> API[Express API]
  B[Journal] --> API
  I[Identity] --> API
  A[Administration] --> API
  F[Registered future app] --> API
  API --> M[(MongoDB replica set)]
  API --> C[Cloudinary]
  API --> T[Turnstile siteverify]
  M --> J[Leased delivery jobs]
  J --> E[Mailtrap HTTPS]
```

The API connects once per process with a pool of eight. Frontends import a typed workspace client and share query caching, navigation, accessible forms and theme tokens. The portfolio reads the published profile, with a small build-time fallback containing the supplied biography. Direct client rendering recovers after transient API failures. Public Pages Functions return metadata and semantic HTML before hydration by React. Private routes carry noindex and private cache directives.

## Data ownership and indexing

```mermaid
erDiagram
 USER ||--o{ SESSION : owns
 USER ||--o{ ASSIGNMENT : receives
 APPLICATION ||--o{ ASSIGNMENT : scopes
 USER ||--o{ COMMENT : writes
 CONTENT ||--o{ COMMENT : contains
 CONTENT ||--o{ REVISION : retains
 CONTENT ||--o{ INTERACTION : receives
 USER ||--o{ INTERACTION : records
 CONTENT ||--o{ JOB : schedules
 SUBSCRIBER ||--o{ JOB : receives
```

| Model family                         | Fields, indexes and retention                                                                                                                                                                                                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User, Session, Code                  | Unique normalized email, unique session-token digest, compound email/purpose, TTL on temporary codes and sessions. Explicit idle, absolute expiry and attempt checks. Password and TOTP material are excluded from API serializers. |
| Content                              | Kind-scoped content types share lifecycle and ordering. Unique (kind, aliases) reserves current and former slugs. Weighted text index covers title, summary and body. Publication queries filter kind, state and timestamp.         |
| Revision, WorkingDraft               | Version snapshots refer to content IDs. Working drafts are private per editor, content kind and entry key, with 30-day TTL.                                                                                                         |
| Comment, Report, Interaction         | Plain-text comments have bounded reply depth. Unique user/comment reports and unique user/article/action interactions.                                                                                                              |
| Application, Assignment, Role        | Reviewed origins, namespaced grants and custom permission sets. Ordinary identity accounts have zero admin privileges.                                                                                                              |
| Subscriber, Job, MailLog, Quota      | Double-opt-in, hashed tokens, durable unique delivery keys, leases and budget reservations. Delivery log retention is 30 days. Finished publication keys persist to prevent repeated fan-out.                                       |
| Media, Inbox, Guestbook              | Cloudinary identifiers and public URLs, private inquiries and moderated public notes. Media binaries stay off the database.                                                                                                         |
| Audit, Metric, Notification, Setting | 180-day administrative records, 90-day aggregate traffic, expiring notifications, bounded settings.                                                                                                                                 |

A MongoDB replica set is required for content transactions, bulk edits and account deletion. The index migration adds missing alias reservations and creates declared indexes. It preserves existing data and indexes. Resolve legacy uniqueness conflicts before retrying a failed migration.

## Publication

```mermaid
flowchart LR
  D[Draft] --> R[Review]
  R --> S[Scheduled]
  R --> P[Published]
  S -->|timestamp reached| V[Public read query]
  P --> V
  D --> U[Unlisted]
  V --> H[Archive or trash]
  H --> D
  S --> J[Unique publication job]
  P --> J
  J --> B[Cursor over verified subscribers]
  B --> N[Individual unique notification jobs]
```

An approved article can become visible while the server sleeps. Reads evaluate the timestamp directly. The notification runner wakes on ordinary requests and processes bounded batches. It can lag publication on a quiet site. Delivery ambiguity is held for review. Email acceptance by the provider and final inbox delivery are distinct events.

## Media

```mermaid
sequenceDiagram
 participant A as Authorized client
 participant API
 participant C as Cloudinary
 participant DB as Atlas
 A->>API: Multipart file, fixed folder, metadata
 API->>API: Verify origin, session, scope, quota, size and signature
 API->>C: Signed SDK upload with allowed formats
 C-->>API: Public asset identifier and URL
 API->>DB: Save metadata
 API-->>A: Asset record
```

Profile photos use a server-selected user folder. Other destinations come from an allowlist. Résumé PDFs belong under portfolio/resume. The provider must accept the file as the declared media format. An image URL in a public article is a public asset.
