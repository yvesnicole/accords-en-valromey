---
name: festival-edition
description: Use when preparing a new festival year or changing its concerts, musicians, dates, prices or HelloAsso ticketing on the Accords en Valromey site, or when French and English content may be out of sync. Triggers - "édition 2027", "nouveau concert", "changer les dates", "ajouter un musicien", "mettre à jour les tarifs".
---

# Festival Edition

Edition data lives in CMS content AND in hardcoded page text. Changing only the MDX leaves old dates online.

Start and finish with `node .claude/skills/festival-edition/scripts/check-content.mjs 2027` (the target year). It reports FR/EN gaps, missing or heavy images, wrong-domain emails, and lines in `src/` that mention another year (biographies, concerts and past editions excluded).

It cannot see outdated text without a year. Also search `src/` for departed musicians, last year's composers, and "cette année" / "this year". Done means: 0 errors, and each remaining warning reviewed.

## Before editing

Sync with `origin/main` (editors commit there through TinaCMS). Ask for what is missing: dates and times, programmes, posters, line-up, bios, photo credits, prices, HelloAsso event and membership URLs. Never invent these. A concert needs `image` and `mapsLink`, and a musician needs `photo`: without them the page shows a broken image or an empty link. Hold back an item that lacks one and list it for the user.

## What to change

| Item | Where |
|---|---|
| Concerts | `src/content/concerts/{fr,en}/<key>.mdx` |
| Musicians | `src/content/musicians/{fr,en}/<key>.mdx` (filtered by `editions`) |
| Dates, names, composers in intro | `src/content/homepage/{fr/accueil,en/home}.mdx`, and fallbacks in `src/pages/index.astro`, `src/pages/en/index.astro` |
| Programme page: dates, number of concerts, Alice Lesur paragraph | `src/pages/programmation.astro`, `src/pages/en/program.astro` |
| Prices (both languages, three tiers) | `src/data/pricing.ts`; the home pages use tiers 0-2 |
| Ticketing event | `BASE` in `src/components/tickets/HelloAssoWidget.astro`; a concert's `helloAssoLink` overrides the ticket page |
| Membership and donation links | `src/content/support-info/{fr,en}/soutenir.mdx` |
| Partners (shown on `/soutenir/`) | `src/content/sponsors/{fr,en}/sponsors.mdx` |
| Ticket conditions | `src/content/ticket-info/{fr,en}/billetterie.mdx` |

## Rules of this codebase

- **Editions:** `CURRENT_EDITION` in `src/data/edition.ts` selects what home, programme and musicians show. Concerts belong to the year of their `date`; musicians to the years in `editions` (empty = current edition). While the current edition has none, black "coming soon" frames appear; adding the first one replaces ALL frames of that page, so publish the line-up together. Never delete past content: `/editions-precedentes/` displays it.
- **Changing year:** set `editions` on every musician that has none, add `src/content/past-editions/{fr,en}/edition-<year>.mdx` (year, dates, review), then bump `CURRENT_EDITION`. A returning musician gets both years.
- **Ticketing:** `TICKETING_OPEN` in `src/data/edition.ts` hides prices and the HelloAsso widget. Set it to `true` only after updating `BASE` and the prices.
- **Next concert:** the home page shows the first concert of the edition, even after it has taken place, unless the code compares dates and the site is rebuilt.
- **Pairs:** each item has one FR and one EN file with the same ASCII `translationKey`. Name new files after the key. Identify existing ones by frontmatter, not filename: `mariam-chitanava.mdx` holds another musician.
- **Times:** stored in UTC, displayed in Europe/Paris by `formatConcertDate`. 19:00 in Champagne is `T17:00:00.000Z` in summer (`T18:00:00.000Z` in winter). In the admin, editors in France simply pick 19:00.
- **Images:** in `public/images/`, lowercase ASCII names, no spaces, under 500 KB. They are served as is, with no optimisation: `sips -Z 1600 -s format jpeg -s formatOptions 75 in.jpg --out out.jpg`.
- **HelloAsso** returns 403 to `curl`. Ask the user to open the links in a browser; do not report them as broken or as verified.

Before publishing, check home, programme, musicians and tickets in both languages with `npm run preview`. Publish with the `deploy-netlify` skill, once the HelloAsso event is open.
