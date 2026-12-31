#!/usr/bin/env bash
# Checks that a site works: bash dev/try-site.sh https://the-address
# It asks the AI one tiny question, which costs far less than a cent.
set -euo pipefail
site="${1%/}"

# In the first seconds after publishing the old page can still come, and its files are gone. So every try starts with the page.
whole() {
  local page file
  page=$(curl -sS --fail "$site/") && grep -q "SkillSet" <<< "$page" || return 1
  for file in $(grep -oE '/_next/static/[^"\\ ]+\.(js|css)' <<< "$page" | sort -u) /guide/guide.mp4 /guide/guide-tall.mp4; do
    curl -sS --fail -o /dev/null -r 0-99 "$site$file" || { echo "Not there yet: $file"; return 1; }
  done
}
for try in {1..12}; do
  whole && break
  [ "$try" = 12 ] && { echo "::error::The page or one of its files does not come."; exit 1; }
  sleep 5
done
echo "The page opens, and all its files are there."

# An iPhone plays the film only when it comes in parts.
part=$(curl -sS -o /dev/null -w '%{http_code}' -r 0-1 "$site/guide/guide.mp4")
[ "$part" = 206 ] || { echo "::error::The film does not come in parts: $part"; exit 1; }
echo "The film comes in parts."

status=$(curl -sS --fail --retry 5 --retry-delay 5 --retry-all-errors "$site/api/status")
echo "The API answers: $status"

if grep -q '"live":true' <<< "$status"; then
  answer=$(curl -sS --fail -H 'content-type: application/json' -d '{"mission":"rosa","cause":"lost-answer","text":"tap the button twice very fast"}' "$site/api/check")
  echo "The AI answers: $answer"
  grep -q '"live":true' <<< "$answer" || echo "::warning::The site is live, but the AI did not answer, so the practice crew plays. Look at the Worker's logs in Cloudflare."
else
  echo "::notice::The site is live with the practice crew. The AI is off until its address, model and key are set."
fi
