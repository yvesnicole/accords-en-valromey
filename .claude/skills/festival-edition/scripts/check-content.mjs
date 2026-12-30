#!/usr/bin/env node
// Usage: node check-content.mjs [year]   (run from the repo root). Exits 1 on ERROR.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = process.cwd();
const matter = createRequire(path.join(root, 'package.json'))('gray-matter');
const year = process.argv[2];
const errors = [], warnings = [];
const contentDir = path.join(root, 'src/content');

// Compare against real directory entries: macOS ignores case, Netlify (Linux) does not.
function findPublic(url) {
  let dir = path.join(root, 'public');
  for (const part of decodeURIComponent(url).split('/').filter(Boolean)) {
    if (!fs.existsSync(dir)) return null;
    const hit = fs.readdirSync(dir).find((f) => f.normalize('NFC') === part.normalize('NFC'));
    if (!hit) return null;
    dir = path.join(dir, hit);
  }
  return dir;
}

const heavy = new Map();
for (const c of fs.readdirSync(contentDir, { withFileTypes: true })) {
  if (!c.isDirectory() || c.name.startsWith('.')) continue;
  const keys = { fr: new Map(), en: new Map() };
  for (const locale of ['fr', 'en']) {
    const dir = path.join(contentDir, c.name, locale);
    if (!fs.existsSync(dir)) { errors.push(`${c.name}/${locale}: folder missing`); continue; }
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.mdx'))) {
      const id = `${c.name}/${locale}/${f}`;
      const raw = fs.readFileSync(path.join(dir, f), 'utf8');
      const { data } = matter(raw);
      if (data.locale !== locale) errors.push(`${id}: locale "${data.locale}" in folder ${locale}`);
      const key = data.translationKey;
      if (!key) errors.push(`${id}: translationKey missing`);
      else if (keys[locale].has(key)) errors.push(`${id}: duplicate translationKey "${key}"`);
      else keys[locale].set(key, id);
      const title = data.name ?? data.title;
      if (!title) errors.push(`${id}: name/title missing`);
      const images = [['image', data.image], ['photo', data.photo],
        ...(data.photos ?? []).map((p) => ['photos', p?.image]),
        ...(data.sponsors ?? []).map((s) => ['sponsors', s?.logo])];
      for (const [field, url] of images) {
        if (!url || /^https?:/.test(url)) continue;
        const file = findPublic(url);
        if (!file) errors.push(`${id}: ${field} not found: ${url}`);
        else if (fs.statSync(file).size > 500_000) heavy.set(url, fs.statSync(file).size);
      }
      if (/@accordsenvalromey\.fr/.test(raw)) warnings.push(`${id}: email uses .fr, the domain is .com`);
    }
  }
  for (const [a, b] of [['fr', 'en'], ['en', 'fr']])
    for (const [k, id] of keys[a]) if (!keys[b].has(k)) errors.push(`${id}: no ${b} file with translationKey "${k}"`);
}
for (const [url, size] of heavy) warnings.push(`${url}: ${(size / 1e6).toFixed(1)} MB image`);

// Page code: hardcoded images and emails, then other years when a target year is given.
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : /\.(astro|ts|mdx)$/.test(e.name) ? [path.join(d, e.name)] : []);
for (const f of walk(path.join(root, 'src'))) {
  const isContent = f.startsWith(contentDir);
  fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
    const at = `${path.relative(root, f)}:${i + 1}`;
    if (!isContent) {
      if (/@accordsenvalromey\.fr/.test(l)) warnings.push(`${at}: email uses .fr, the domain is .com`);
      for (const [, url] of l.matchAll(/['"](\/images\/[^'"]+\.\w+)['"]/g))
        if (!findPublic(url)) warnings.push(`${at}: hardcoded image not found: ${url}`);
    }
    // Biographies cite many years; concerts and past editions are filtered by year on the site.
    if (!year || /content[\\/](musicians|concerts|past-editions)[\\/]/.test(f)) return;
    const other = (l.match(/\b20[2-9]\d\b/g) ?? []).filter((y) => y !== year);
    if (other.length) warnings.push(`${at}: mentions ${[...new Set(other)].join(', ')}`);
  });
}
for (const w of warnings) console.log(`WARN  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(`${errors.length ? 'FAIL' : 'OK  '} content: ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
