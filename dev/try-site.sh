#!/usr/bin/env bash
# Checks that a site works: bash dev/try-site.sh https://the-address
# It asks the AI one tiny question, which costs far less than a cent.
set -euo pipefail
site="${1%/}"

page=$(curl -sS --fail --retry 8 --retry-delay 5 --retry-all-errors "$site/")
grep -q "SkillSet" <<< "$page"
echo "The page opens."

# Every file the page asks for has to be there. Right after publishing that can take a moment.
grep -oE '/_next/static/[^"\\ ]+\.(js|css)' <<< "$page" | sort -u | while read -r file; do
  curl -sS --fail -o /dev/null --retry 8 --retry-delay 3 --retry-all-errors "$site$file"
done
echo "All its files are there."

status=$(curl -sS --fail --retry 5 --retry-delay 5 --retry-all-errors "$site/api/status")
echo "The API answers: $status"

if grep -q '"live":true' <<< "$status"; then
  answer=$(curl -sS --fail -H 'content-type: application/json' -d '{"mission":"rosa","cause":"lost-answer","text":"tap the button twice very fast"}' "$site/api/check")
  echo "The AI answers: $answer"
  grep -q '"live":true' <<< "$answer" || echo "::warning::The site is live, but the AI did not answer, so the practice crew plays. Look at the Worker's logs in Cloudflare."
else
  echo "::notice::The site is live with the practice crew. The AI is off until its address, model and key are set."
fi
