#!/usr/bin/env sh
# Block committing common secret filenames even if content scan misses them.
set -eu

blocked='(\.env$|\.env\.local$|\.env\.production$|credentials\.json$|id_rsa$|\.pem$)'
staged=$(git diff --cached --name-only --diff-filter=ACM || true)

if [ -z "$staged" ]; then
  exit 0
fi

echo "$staged" | grep -E "$blocked" >/tmp/ac-blocked-secrets 2>/dev/null && {
  echo "Refusing to commit secret-like paths:"
  cat /tmp/ac-blocked-secrets
  echo "Use .env.example for templates only."
  exit 1
} || true

# secretlint on staged files (ignore deleted)
files=$(echo "$staged" | tr '\n' '\0' | xargs -0 -I{} sh -c 'test -f "$1" && printf "%s\0" "$1"' _ {} | tr '\0' '\n' || true)
if [ -n "$files" ]; then
  # shellcheck disable=SC2086
  echo "$files" | tr '\n' '\0' | xargs -0 npx secretlint
fi
