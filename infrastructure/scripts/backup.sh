#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${MONGODB_URI:?Set database URI}" "${AGE_RECIPIENT:?Set an age public recipient key}"
output=${1:?Supply a new archive filename}
[[ ! -e "$output" ]] || { echo "Choose an unused output path"; exit 1; }
tmp=$(mktemp "${output}.XXXXXX")
trap 'rm -f "$tmp"' EXIT
mongodump --uri="$MONGODB_URI" --archive --gzip | age -r "$AGE_RECIPIENT" > "$tmp"
ln "$tmp" "$output"
