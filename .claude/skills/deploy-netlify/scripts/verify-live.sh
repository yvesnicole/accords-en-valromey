#!/usr/bin/env bash
# Usage: verify-live.sh [path "text expected on that page"]   (run from the repo root)
# SITE overrides the host, TIMEOUT the polling limit in seconds.
set -uo pipefail
SITE="${SITE:-https://accordsenvalromey.com}"; TIMEOUT="${TIMEOUT:-300}"; fail=0
if [ $# -eq 1 ]; then echo "usage: verify-live.sh [path text]"; exit 2; fi
if [ $# -ge 2 ]; then
  end=$((SECONDS + TIMEOUT)); found=0
  while :; do
    # Astro escapes apostrophes, quotes and ampersands in text: decode before comparing.
    body="$(curl -sL -m 20 "$SITE$1" | sed "s/&#39;/'/g; s/&#34;/\"/g; s/&quot;/\"/g; s/&lt;/</g; s/&gt;/>/g; s/&amp;/\&/g")"
    if grep -qF -- "$2" <<<"$body"; then found=1; break; fi
    [ $SECONDS -ge $end ] && break
    sleep 10
  done
  if [ $found = 1 ]; then echo "OK   new version live on $1"; else echo "FAIL text not found on $1 after ${TIMEOUT}s"; fail=1; fi
fi
routes="$(cd src/pages && find . -name '*.astro' | sed -E 's|^\.||; s|\.astro$|/|; s|/index/$|/|' | sort)"
out="$(printf '%s\n' $routes /admin/ /robots.txt /sitemap-index.xml | xargs -P 6 -I{} curl -s -o /dev/null -m 20 -w '%{http_code} {}\n' "$SITE{}")"
bad="$(grep -v '^200 ' <<<"$out")"
if [ -n "$bad" ]; then echo "FAIL routes:"; echo "$bad"; fail=1; else echo "OK   $(wc -l <<<"$out" | tr -d ' ') routes return 200"; fi
canon="$(curl -s -m 20 "$SITE/" | grep -oE 'rel="canonical" href="[^"]*"' | cut -d'"' -f4)"
case "$canon" in "$SITE"/*) echo "OK   canonical $canon";; *) echo "WARN canonical is '$canon', expected $SITE/ (SEO)";; esac
exit $fail
