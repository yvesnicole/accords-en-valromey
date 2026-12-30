---
name: tinacms-astro-content-wiring
description: Use when connecting TinaCMS MDX content to Astro .astro pages, when pages show hardcoded data but TinaCMS content exists, when adding data-driven sections that should be editable in TinaCMS admin, or when migrating placeholder content to CMS-managed content. Triggers: "show concerts from CMS", "wire Tina data to page", "use CMS content in Astro", "connect content collection to component".
---

# TinaCMS → Astro Content Wiring

## Overview

Wire TinaCMS MDX content into Astro `.astro` pages. The pipeline: content schema → MDX files → typed fetchers reading the files with `gray-matter` → pages. The generated Tina client is used by the admin, not by the pages.

## When to Use

- Pages show hardcoded/placeholder data but TinaCMS content (MDX files) exists
- Adding a new data-driven section that should be editable in TinaCMS admin
- Migrating from inline data arrays to CMS-managed content
- User says: "show concerts from CMS", "use real content", "wire up the data"

**Do NOT use for:**
- UI-only changes (styling, layout) without data changes
- Content creation inside existing MDX files (use TinaCMS admin UI or edit MDX directly)

## The Full Pipeline

```
tina/config.ts          → Defines schema (collections, fields) for the admin
        ↓ (editors save; Tina commits to main)
src/content/<collection>/{fr,en}/*.mdx
        ↓ (gray-matter, at build time)
src/lib/data.ts         → Hand-written Cms* types + fetchers (getConcerts, getFestival, ...)
        ↓ (import in .astro pages)
src/lib/utils.ts        → mapConcertToProps / mapMusicianToProps / renderMarkdown
        ↓
Components              → Receive typed props, render content
```

A new field therefore needs: `tina/config.ts`; the `Cms*` interface AND the mapping in `src/lib/data.ts`; for concerts and musicians, also the mapper in `src/lib/utils.ts`; then the component's `Props` and markup. A field missing from a mapping is silently dropped.

## Step-by-Step

### 1. Verify Schema Exists in `tina/config.ts`

Check that the collection and fields you need are defined:

```typescript
// tina/config.ts
{
  name: 'concert',
  path: 'src/content/concerts',
  format: 'mdx',
  fields: [
    { type: 'string', name: 'title', required: true },
    { type: 'datetime', name: 'date', required: true },
    { type: 'string', name: 'locale', options: ['fr', 'en'] },
    { type: 'string', name: 'translationKey', required: true },
    { type: 'rich-text', name: 'program', isBody: true },
    { type: 'image', name: 'image' },
    // ...
  ],
}
```

**If the schema doesn't exist**: Add the collection, run `npm run schema:sync` to regenerate (stop it with Ctrl+C once synced), then commit `tina/tina-lock.json` and `tina/__generated__/`. For a repeated list, copy `ticketInfo.cards`.

### 2. Verify Content MDX Files Exist

One file per locale with the same `translationKey`. Fetchers match on frontmatter, not on the filename. Create the folder and files before calling the fetcher: a missing folder fails the build. Single-document fetchers such as `getFestival` have their key hardcoded, so do not change it in the CMS.

```
src/content/concerts/fr/opening-2026.mdx
src/content/concerts/en/opening-2026.mdx
```

Each file needs `locale` and `translationKey` in frontmatter:

```markdown
---
title: "Concert d'Ouverture"
date: 2026-08-20T19:00:00.000Z
locale: fr
translationKey: opening-2026
---
```

### 3. Use or Extend `src/lib/data.ts`

The project already has typed fetchers. Import them in your page:

```typescript
// In .astro frontmatter
import { getConcerts, getConcert, getMusicians, getFestival, getHomepage, getTicketInfo, getContactInfo, getSupportInfo } from '../lib/data';
import type { CmsConcert, CmsMusician, CmsFestival } from '../lib/data';
```

**If you need a new fetcher**, add it to `src/lib/data.ts`:

```typescript
// Example: fetch a single musician by translationKey
export async function getMusician(translationKey: string, locale: string) {
  const musicians = await getMusicians(locale);
  return musicians.find((m) => m.translationKey === translationKey) ?? null;
}
```

### 4. Consume Data in .astro Pages

Copy the closest real page; its props match the current components:

| Need | Model |
|---|---|
| List with rich text | `src/pages/musiciens.astro` (`mapMusicianToProps`, `renderMarkdown`) |
| Concerts | `src/pages/programmation.astro` (`mapConcertToProps`, `ConcertCarousel`, empty state) |
| Single document | `src/pages/soutenir.astro` |
| Repeated list in a document | `src/pages/billetterie.astro` (`ticketInfo.cards`) |

```astro
---
// From src/pages/programmation.astro: map raw CMS data before passing it on.
const rawConcerts = await getConcerts(locale);
const concerts = await Promise.all(rawConcerts.map((c) => mapConcertToProps(c, locale)));
---
{concerts.length > 0 ? <ConcertCarousel concerts={concerts} /> : <p>Aucun concert annoncé pour le moment.</p>}
```

Never pass a raw `CmsMusician` or `CmsConcert` to a component: names differ (`bio` / `biography`, `image` / `poster`).

### 5. Verify

`bash .claude/skills/deploy-netlify/scripts/precheck.sh`, then `npm run preview` and check both languages.

### What Is Still Hardcoded

All 14 pages read CMS content. These parts are not in the CMS: prices (`src/data/pricing.ts`), the HelloAsso event URL (`src/components/tickets/HelloAssoWidget.astro`), the intro text of `programmation.astro` / `en/program.astro`, the page banners, titles and section headings, and the footer. CMS fields often have a hardcoded `||` fallback: update it when the CMS text changes, or it goes stale unnoticed.

## Quick Reference

| Task | File | Pattern |
|------|------|---------|
| Check schema | `tina/config.ts` | Collection definition with fields |
| Check types | `src/lib/data.ts` | `Cms*` interfaces, written by hand |
| Fetch all items | `src/lib/data.ts` | `getConcerts(locale)` / `getMusicians(locale)` |
| Fetch single by key | `src/lib/data.ts` | `getConcert(key, locale)` / `getFestival(locale)` |
| Use in page | `.astro` frontmatter | `await getConcerts(locale)` then pass to components |
| Handle rich text | `src/lib/utils.ts` | `await renderMarkdown(body)` + `set:html`. Plain Markdown only: MDX components are not rendered |

## Common Mistakes

| Mistake | Fix |
|---------|-----|
| Using `astro:content` to query | Use `src/lib/data.ts` — Tina owns content, not Astro |
| Forgetting locale filter | Always pass `locale` to fetchers to get correct language |
| Not handling empty arrays | Always check `concerts.length > 0` before rendering |
| Mutating TinaCMS types | Types from `tina/__generated__/types.ts` are auto-generated — don't edit |
| Forgetting to regenerate types | After schema changes, run `tinacms dev` to update generated types |
| Using wrong translationKey | The key must match EXACTLY between FR and EN MDX files |
