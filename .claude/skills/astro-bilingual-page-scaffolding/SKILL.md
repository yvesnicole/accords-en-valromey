---
name: astro-bilingual-page-scaffolding
description: Use when adding a new page to a bilingual Astro site that uses parallel .astro files per locale (FR root + /en/ subdir). Triggers: "add new page", "create page for festival", "add route", "new section of the site", "scaffold bilingual page".
---

# Astro Bilingual Page Scaffolding

## Overview

Add a new page to a bilingual Astro site where each locale has its own `.astro` file (not dynamic `[locale]` routing). Covers the full checklist: page files, navigation, route mapping, i18n keys, and optional TinaCMS content.

## When to Use

- Adding a new route/page to a bilingual Astro site
- Site uses parallel `.astro` files: `src/pages/page.astro` (FR) + `src/pages/en/page.astro` (EN)
- Site uses `astro-i18n-aut` or similar static i18n approach
- User says: "add new page", "create a page for X", "add a route to the site"

**Do NOT use for:**
- Adding content to an existing page (edit the page directly)
- Changing page layout only (edit the existing `.astro` file)
- Single-language sites (simpler — just create one `.astro`)
- Sites using dynamic `[locale]` routing (different pattern)

## The Full Checklist

Adding a bilingual page touches these locations:

```
1. src/pages/new-page.astro          ← FR version
2. src/pages/en/new-page.astro       ← EN version
3. src/i18n/utils.ts                 ← Route slug mapping (if slugs differ between locales)
4. src/components/layout/Header.astro ← Navigation link (and Footer.astro, which has its own links)
5. src/i18n/ui.ts                    ← New i18n keys (nav label, page-specific strings)
6. (optional) tina/config.ts + src/content/<collection>/{fr,en}/*.mdx ← TinaCMS content
7. (optional) src/lib/data.ts        ← Typed fetcher for the new collection
```

## Step-by-Step

### 1. Create FR Page (`src/pages/new-page.astro`)

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { getLangFromUrl, useTranslations } from '../i18n/utils';

const locale = getLangFromUrl(Astro.url);
const t = useTranslations(locale);

// Page title for <title> tag (use t() for i18n, or inline)
const pageTitle = locale === 'fr'
  ? 'Nouvelle Page — Accords en Valromey'
  : 'New Page — Accords en Valromey';
---

<BaseLayout title={pageTitle}>
  <section class="max-w-7xl mx-auto px-6 py-section">
    <h1 class="font-serif text-4xl font-bold mb-6">
      {locale === 'fr' ? 'Titre de la page' : 'Page Title'}
    </h1>
    <!-- Page content -->
  </section>
</BaseLayout>
```

### 2. Create EN Page (`src/pages/en/new-page.astro`)

Same structure, English content, with two differences: imports go up one more level (`../../layouts/BaseLayout.astro`), and the layout needs `lang="en"`, because it defaults to `fr`:

```astro
<BaseLayout title="New Page — Accords en Valromey" description="..." lang="en">
```

The file path determines the route:
- `src/pages/en/new-page.astro` → `/en/new-page/`
- English slug may differ from French — map it in step 3.

### 3. Update Route Slug Mapping (if slugs differ)

If the English slug differs from the French slug, add to `src/i18n/utils.ts`:

```typescript
// In translateSlug() function, add to BOTH direction maps:
const routeMap: Record<string, Record<string, string>> = {
  fr: {
    // ... existing mappings ...
    '/nouvelle-page/': '/new-page/',
  },
  en: {
    // ... existing mappings ...
    '/new-page/': '/nouvelle-page/',
  },
};
```

**If slugs are identical in both languages** (e.g., `/contact/` → `/en/contact/`), no mapping change needed — the URL structure auto-works.

### 4. Add Navigation Link

In `src/components/layout/Header.astro`, add to the `navLinks` array:

```astro
const navLinks = [
  // ... existing links ...
  {
    href: locale === 'fr' ? '/nouvelle-page/' : '/en/new-page/',
    label: t('nav.new-page'),  // requires step 5
  },
];
```

### 5. Add i18n Keys

In `src/i18n/ui.ts`, add to BOTH dictionaries:

```typescript
export const ui = {
  fr: {
    // ... existing keys ...
    'nav.new-page': 'Nouvelle Page',
    'new-page.heading': 'Titre de la page',
    'new-page.description': 'Description de la page.',
  },
  en: {
    // ... existing keys ...
    'nav.new-page': 'New Page',
    'new-page.heading': 'Page Title',
    'new-page.description': 'Page description.',
  },
} as const;
```

TypeScript auto-infers the new keys via `type UiKey = keyof typeof ui.en`. No manual type updates needed.

### 6. (Optional) Create TinaCMS Content

If the page content should be editable in TinaCMS:

There is no generic `pages` collection and no `getPage()`. Add a collection to `tina/config.ts`, create one MDX file per locale with the same `translationKey`, and add a fetcher to `src/lib/data.ts`. Follow the `tinacms-astro-content-wiring` skill.

## Quick Reference

| Step | File | What to do |
|------|------|------------|
| 1 | `src/pages/new-page.astro` | Create FR page with BaseLayout, locale detection, content |
| 2 | `src/pages/en/new-page.astro` | Create EN page (mirror structure, English content) |
| 3 | `src/i18n/utils.ts` | Add slug mapping if FR/EN slugs differ |
| 4 | `src/components/layout/Header.astro` | Add `navLinks` entry with locale-conditional href |
| 5 | `src/i18n/ui.ts` | Add keys to BOTH `fr` and `en` dictionaries |
| 6 | `tina/config.ts`, `src/content/<collection>/{fr,en}/`, `src/lib/data.ts` | (Optional) TinaCMS collection, content and fetcher |

## Page Template

Copy `src/pages/soutenir.astro` and `src/pages/en/support-us.astro`: banner with the `h1` inside, then `SectionTitle`, then content. This keeps the new page consistent with the others. Always pass `title` and `description`.

## Verify

1. `bash .claude/skills/deploy-netlify/scripts/precheck.sh`: no new type errors, two more pages built.
2. `npm run preview`: both URLs, the language switcher in both directions, and the header at 1024 px wide (a new link can overflow).

## Common Mistakes

| Mistake | Fix |
|---------|-----|
| Forgetting `trailingSlash: 'always'` | All internal links MUST end with `/` — e.g., `href="/nouvelle-page/"` not `href="/nouvelle-page"` |
| Adding nav link without i18n key | Check that `t('nav.new-page')` has entries in BOTH `fr` and `en` in `ui.ts` |
| EN page without `lang="en"` | `<BaseLayout lang="en">`, otherwise the page is announced as French |
| Forgetting the EN page file | Both `src/pages/page.astro` and `src/pages/en/page.astro` must exist |
| Slug mapping only in one direction | Add to BOTH `fr→en` and `en→fr` maps in `translateSlug()` |
| Text shared by several pages hardcoded | Put it in `ui.ts` and use `t()`. Text used on one page may stay in that page's FR or EN file, as elsewhere on the site |
| Not testing both locales | After creating, verify both `/page/` and `/en/page/` render correctly |
| Missing `BaseLayout` import | Every page must wrap content in `<BaseLayout>` for SEO, fonts, and layout |
