# Maintenance and recovery

## Back up and rehearse a restore

Install MongoDB Database Tools and age on a trusted operator machine. Keep backups outside the repository with restricted access. Set MONGODB_URI through the operator’s secret manager. Set AGE_RECIPIENT to an offline recovery identity’s public key. Run the script with a fresh path.

```sh
infrastructure/scripts/backup.sh /secure/backups/shefin-YYYY-MM-DD.archive.age
```

The script streams a gzip archive through age, creates a private temporary file, and links the completed archive to a previously unused output name. It never writes an unencrypted dump to disk.

Rehearse with a clean and isolated database before restoring production. Use a separate empty restore target. Avoid copying production secrets into logs or shell history. For a full rehearsal including encrypted TOTP seeds, use an isolated copy of the matching encryption key and keep external delivery disabled.

```sh
set -o pipefail
age -d -i "$AGE_IDENTITY_FILE" "$ARCHIVE_FILE" |
  mongorestore --uri="$RESTORE_URI" --archive --gzip \
    --nsFrom='shefin.*' --nsTo='shefin_restore.*'
```

Replace the source namespace with the real database name. Verify document counts, indexes, public content and privileged sign-in. Revoke restored sessions and temporary challenges before enabling a restored production environment. Review pending delivery jobs against provider records. Store Cloudinary asset backups and service secrets separately. MongoDB backups contain references to those assets.

For a local rehearsal, start the supplied MongoDB Compose service and install mongodump, mongorestore, age and age-keygen on PATH. From the repository root run `pnpm test:recovery`. The command creates two uniquely named disposable databases on loopback port 27018 and generates a temporary encryption identity. It invokes the real backup script, restores into the second database, compares documents and indexes, then cleans up its databases and temporary files.

## Diagnostics

- A public 503 health response means the database connection is unavailable. Check Atlas network rules, user access, URI encoding and DNS. Do not expose detailed provider errors in public responses.
- If sign-in succeeds but sessions disappear, confirm HTTPS, the API hostname, exact origins and credentials-included fetches. Use the same hostname family for all local apps. Check absolute and idle timestamps and account suspension.
- For a missing OTP, confirm sandbox vs production, inbox ID, verified sender and quota reservations. Check acceptance in the Mailtrap dashboard. Request a replacement after the cooldown. Logs do not contain the OTP.
- If uploads fail, inspect provider configuration, signature/format checks, 5 MiB limit, destination folder and daily cap. Private or unsupported résumé PDFs can be replaced with the public static fallback.
- If a scheduled article is unavailable, verify its UTC timestamp, publication state and current slug. Visibility is independent of the notification queue.
- A processing mail job whose lease expired is moved to review. Check the provider dashboard before retrying. Cursor-based publication jobs can safely resume from a durable position. Log records distinguish provider acceptance, failure and uncertain outcomes.
- If search returns few results, check the weighted text index and publication state. Search uses MongoDB text matching and pagination, so partial words may need a full term.
- When a provider quota is reached, the API surfaces an error and preserves durable pending work. Review daily/monthly limits, storage and the delivery queue before resuming large publishing operations.
- Monitor Pino status and request latency, aggregate traffic, jobs and email failure counts. Logs contain request IDs, method, status and latency. Application logs omit passwords, bodies, OTPs and raw session tokens.
- Run lint, type checking, database tests, browser tests, production builds and dependency audit after updates. CI uses bounded time, a single job and cancellation of superseded branch runs.
