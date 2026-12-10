# Administration

Register and verify the owner account, then bootstrap it from a private terminal as described in the README. Open the admin application and sign in through identity using the authenticator code. The overview is computed from current database counts and recent administrative activity. Traffic reports provide daily aggregate views and a selectable 7-, 30- or 90-day window.

## Portfolio content

Edit the seeded Profile entry. Its title is the owner name, summary is the introduction, cover is the optional profile photograph and alt is its description. Additional attributes are a JSON object of string values. Profile keys include role, degree, year, institution, location and availability. Leave unknown claims empty. The default terrain illustration appears until the owner supplies a photograph.

Use separate entries for skills, projects, education, experience, certifications, achievements, links and résumé versions. Publish an entry to display it. Project descriptions, details, category, tags, cover, links and metadata are editable. Labels such as repository, demo, documentation, collaborators, challenges and lessons can be stored as attributes. Use url for social links and résumé downloads. Put the latest résumé first by publication date. If PDF delivery is disabled in Cloudinary, deploy an explicitly public PDF in apps/portfolio/public and supply its absolute HTTPS URL.

Optional pages use the pages collection with slugs such as now, uses, roadmap, privacy and terms. Edit the seeded privacy and terms to reflect the actual deployment and retention choices. System settings accept a JSON object per group. For example optionalPages can set uses to false. The maintenance group can set portfolio or blog to true. Navigation can hide named menu links. All values are stored server-side.

## Publishing

1. Open Posts and create an entry. Enter the title and optional custom slug. Tags are comma-separated. Set author, category, series, cover and descriptive alt text when appropriate.
2. Write in Tiptap or import Markdown. Use the toolbar for formatting, task lists, tables, code, quotes, links and math. Drop an image into the editor or insert one from the media library. Preview the sanitized output and export Markdown when needed.
3. Autosave keeps a private account draft, retained for 30 days. A draft recovery button appears when reopening the same entry. Save entry commits the selected publication state. Published revisions can be restored into the form, reviewed and saved. Changes to a stale revision require reloading.
4. Draft and review are private. Scheduled requires a publication timestamp. Published is discoverable. Unlisted can be opened by its current URL. Archive and trash remove public access. Use a signed preview link to share a draft intentionally.
5. Changing a slug retains its previous addresses. Reserved names or collisions with a current or historical slug return an error. Bulk status controls operate on checked entries. Duplicate creates a new draft. Permanent deletion requires an administrator with a recent login, a trashed entry and confirmation.

## Communications and media

Moderate pending comments and guestbook entries. Contact inbox details include category, sender, message, notes and state. Replies go through the transactional email service. Subscriber export includes active subscribers only. Delivery logs store outcomes. Verify provider delivery history before retrying an ambiguous job. Publication fan-out uses a separate bulk stream in production.

The media library supports multiple files, folder selection, search, previews, copy URL, metadata edits and removal of unused assets. Deletion checks current entries, retained revisions, working drafts and account avatars.

## Access and operations

The Access screen can create custom roles using the permission catalog in apps/api/src/services/access.ts. Assign global roles to verified MFA-enabled accounts or app-scoped grants under a registered application. Built-in bootstrap admin identities are protected. Ordinary user suspension revokes sessions. Use audit, delivery, usage and diagnostics screens for investigation. System exports include every matching record in one download. Content and inquiries use JSON. Subscriber CSV contains email and subscription date for active subscribers. Each export reads from a single database snapshot in small batches. If a download fails, retry it to obtain a fresh snapshot. Browser memory must accommodate the downloaded file. Use a database backup for complete recovery.

Search **Users** by name or email and filter by verification or suspension status. Results show 25 accounts per page. The **Access** form uses the same directory when selecting an account for a role assignment. Changing the search, status or page clears the selection.

The contact inbox searches sender names, addresses, subjects and messages. Combine a search with an exact category or a status, then use the page controls to reach older inquiries. Internal notes persist across status changes. If another administrator updates the same inquiry first, copy any unsaved text, refresh the inbox and review the latest record before saving.

The upload queue shows transfer progress from the browser to the API. Processing means the server is validating or storing the file. Saved means the API returned its asset record. Rejected files can be retried together after the cause is resolved. For an unconfirmed result, check the library before selecting the file again.

## Replace media in an entry

Upload the replacement and copy its library URL. Open **Replace in content** on the original asset, select the entry, paste the replacement URL and confirm. This updates exact URLs in the cover, body and custom fields, including screenshot lists. Published entries change immediately. Each replacement saves the preceding revision. If another editor saved first, refresh the entry list before trying again.

The admin app uses the inset workspace layout, responsive drawer, cards and color presets from [Studio Admin](https://github.com/arhamkhnz/next-shadcn-admin-dashboard). The complete upstream source and MIT license are in `third_party/studio-admin`. The integrated components in `apps/admin/src/studio` run in the Vite admin app with the existing API and session controls. The editorial queue shows current counts. The activity chart counts events over the last seven days, and the audit feed lists the eight most recent actions.
