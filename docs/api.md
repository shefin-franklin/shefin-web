# REST API

All application requests use /api/v1. The public OpenAPI document is at /api/v1/openapi.json. Read the interactive reference at /docs. Query string parameters, field limits and defaults for content are defined in packages/validation and apps/api/src/routes/content.ts.

Successful operations normally return a JSON object with success and data. Errors have success=false, a stable error code, a user-facing message and a request ID where available. Health, the XML feeds, the generated OpenAPI document and redirects use their standard HTTP response formats.

| Route family                            | Purpose                                                                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| /auth                                   | Registration, OTP, login, logout, account editing, export, deletion and session management                       |
| /account                                | MFA enrollment, email changes, avatar and security activity                                                      |
| /content/{kind}, /content/{kind}/{slug} | Published entries, details and historical slug redirects                                                         |
| /preview/{token}                        | Expiring private article preview                                                                                 |
| /posts/{id}, /comments, /library        | Moderated discussion, reports, bookmarks, reactions, reading history                                             |
| /suggestions, /feed/{site}              | Search suggestions and XML feeds                                                                                 |
| /guestbook, /contact, /newsletter       | Public communications with moderation or verification                                                            |
| /notifications, /analytics              | User notifications and aggregate daily counts                                                                    |
| /apps/{slug}/me                         | Authenticated grants for the requesting application                                                              |
| /admin                                  | Scoped CRUD, revisions, media, database metrics, settings, roles, registry, inbox, exports, logs and diagnostics |

Use X-Shefin-Request: 1 on mutations and a permitted browser Origin. Use credentials: include. There are no browser bearer tokens. An unauthenticated private request returns 401. Permission or origin failures return 403. Missing or private articles return 404. Collisions and stale content updates return 409. Submit If-Match with the numeric content version when editing an entry fetched from the admin list.

List public content with page, q, category, tag, series, author, from, to and sort. Public pages contain 12 items and a more flag. Admin content lists contain 30. GET /content/posts?sort=popular orders published articles by recorded views. Output includes entry IDs for interactions. PUT /posts/{id}/bookmark with enabled=true or false sets the desired state idempotently. Comments are plain text with up to three levels below a top-level comment.

A simple future application can import api from @shefin/api-client and loginLink from @shefin/auth-client. Invoke api('/auth/me') at the start of protected navigation. On HTTP 401 send the browser to loginLink(location.href). Use /apps/{slug}/me and owned API routes for authorization. API routes must enforce every privileged operation regardless of what the client displays.

GET /admin/export/{kind} accepts content, inbox or subscribers. The default response retains the success/data envelope and includes all matching rows. Append ?format=file for a JSON attachment or active-subscriber CSV. The response is private and requires the same scoped admin session as the corresponding records.

### Media references

`GET /admin/media/{id}/usage?page=1` returns up to 25 editable entries and a `more` flag. `POST /admin/media/{id}/replace` accepts `entry` (content ID), `version` (the listed entry’s `__v`) and `replacementUrl` (an existing library URL). Both operations require media management. The entry also requires its corresponding content management permission. A stale version returns HTTP 409.

### Category follows

Signed-in readers can use `PUT /following/categories` with a category and a boolean enabled flag. `GET /following/categories` lists their follows and `GET /following/posts?page=1` retrieves published articles from those categories, twelve per page. The blog exposes these lists from Bookmarks.
