// Looks up every artist of the catalogue on Apple Music and saves what their page shows to
// src/data/appleArtistImages.json:
//   image  - the artist's own picture             (URL template, "{w}x{h}{c}.{f}" is filled in by the site)
//   logo   - the artist's custom logo, if any     (transparent PNG template)
//   bio    - the "About" text: { en, ru } (ru only when Apple has its own Russian text)
//   video  - the animated banner, if any: { square, wide } HLS (.m3u8) URLs, and { squareFrame, wideFrame } still frames
// Run it again after adding artists:  node scripts/fetch-apple-artist-images.mjs
// Artists that are not found (or whose name doesn't match exactly) are listed and left out.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const albumsSource = readFileSync('src/components/Albums.jsx', 'utf8');
const names = new Set();
for (const [, list] of albumsSource.matchAll(/^\s*artist:\s*\[([^\]]*)\]/gm)) {
  for (const [, name] of list.matchAll(/"((?:[^"\\]|\\.)*)"/g)) names.add(name);
}
names.delete('ARTISTNAME');

const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '');
const UA = { 'User-Agent': 'Mozilla/5.0' };

// the first object in the page data that has the given key (the artist header comes first)
function findKey(node, key) {
  if (!node || typeof node !== 'object') return undefined;
  if (key in node && node[key]) return node[key];
  for (const child of Object.values(node)) {
    const found = findKey(child, key);
    if (found) return found;
  }
  return undefined;
}

const motion = (artwork, kind) => artwork?.dictionary?.[kind];

async function lookup(name) {
  const search = await fetch(
    `https://itunes.apple.com/search?entity=musicArtist&limit=10&term=${encodeURIComponent(name)}`
  ).then((r) => r.json());
  const hit = search.results.find((r) => norm(r.artistName) === norm(name));
  if (!hit) return { error: 'not found on Apple Music' };

  const html = await fetch(hit.artistLinkUrl.replace(/\?.*$/, ''), { headers: UA }).then((r) => r.text());
  const data = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/);
  if (!data) return { error: 'page data not found' };
  const page = JSON.parse(data[1]);

  // the artist header: the block that holds circleArtwork / artistLogo / videoArtwork
  const header = findKey(page, 'circleArtwork') ? (function walk(n) {
    if (!n || typeof n !== 'object') return null;
    if ('circleArtwork' in n && 'artistLogo' in n) return n;
    for (const c of Object.values(n)) { const f = walk(c); if (f) return f; }
    return null;
  })(page) : null;
  if (!header) return { error: 'no artist header on the page' };

  const image = header.circleArtwork?.dictionary?.url;
  if (!image) return { error: 'no artwork on the page' };
  const entry = { image };

  const logo = header.artistLogo?.dictionary?.url;
  if (logo) entry.logo = logo;

  const square = motion(header.videoArtwork, 'motionArtistSquare1x1');
  const wide = motion(header.wideVideoArtwork, 'motionArtistFullscreen16x9') || motion(header.wideVideoArtwork, 'motionArtistWide16x9');
  if (square || wide) {
    entry.video = {};
    if (square) Object.assign(entry.video, { square: square.video, squareFrame: square.previewFrame?.url });
    if (wide) Object.assign(entry.video, { wide: wide.video, wideFrame: wide.previewFrame?.url });
  }
  // the "About" text: English from the US storefront, Russian from the Russian one (Apple has no Azerbaijani)
  const bio = {};
  const en = findKey(page, 'bio');
  if (typeof en === 'string') bio.en = en.trim();
  try {
    const ruHtml = await fetch(hit.artistLinkUrl.replace(/\?.*$/, '').replace('/us/', '/ru/'), {
      headers: { ...UA, 'Accept-Language': 'ru' },
    }).then((r) => r.text());
    const ruData = ruHtml.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/);
    const ru = ruData && findKey(JSON.parse(ruData[1]), 'bio');
    if (typeof ru === 'string' && ru.trim() !== bio.en) bio.ru = ru.trim();
  } catch {
    /* no Russian text: the English one is shown */
  }
  if (bio.en || bio.ru) entry.bio = bio;
  return { entry };
}

// translations made by translate-apple-texts.mjs survive a refresh while Apple's English text is unchanged
let previous = {};
try {
  previous = JSON.parse(readFileSync('src/data/appleArtistImages.json', 'utf8'));
} catch {
  /* first run */
}

const result = {};
const missing = [];
for (const name of [...names].sort()) {
  try {
    const { entry, error } = await lookup(name);
    if (entry) {
      const old = previous[name]?.bio;
      if (entry.bio && old && old.en === entry.bio.en) {
        for (const lang of ['ru', 'az']) if (!entry.bio[lang] && old[lang]) entry.bio[lang] = old[lang];
      }
      result[name] = entry;
    }
    else missing.push(`${name}: ${error}`);
  } catch (e) {
    missing.push(`${name}: ${e.message}`);
  }
  await new Promise((r) => setTimeout(r, 400)); // be gentle with Apple's servers
}

mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/appleArtistImages.json', JSON.stringify(result, null, 2) + '\n');
const count = (f) => Object.values(result).filter(f).length;
console.log(`${Object.keys(result).length} of ${names.size} artists saved (${count((e) => e.logo)} with a logo, ${count((e) => e.video)} with an animated banner)`);
if (missing.length) console.log('Not saved:\n  ' + missing.join('\n  '));
