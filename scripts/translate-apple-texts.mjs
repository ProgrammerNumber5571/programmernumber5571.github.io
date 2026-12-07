// Translates the English Apple Music texts (album notes and artist bios) into Russian and Azerbaijani, with
// Google's free web translate endpoint (no key; machine translation, so Azerbaijani especially is rough).
// Texts Apple already has in Russian are kept. Names of artists and albums are shielded from translation.
// Fills notes.ru / notes.az in src/data/appleAlbumData.json and bio.ru / bio.az in src/data/appleArtistImages.json.
// Safe to re-run: only missing translations are made. After new Apple data is fetched, run it again.
//   node scripts/translate-apple-texts.mjs

import { readFileSync, writeFileSync } from 'node:fs';

const ALBUMS = 'src/data/appleAlbumData.json';
const ARTISTS = 'src/data/appleArtistImages.json';
const albumData = JSON.parse(readFileSync(ALBUMS, 'utf8'));
const artistData = JSON.parse(readFileSync(ARTISTS, 'utf8'));

// names to keep verbatim: every artist and album title of the catalogue
const source = readFileSync('src/components/Albums.jsx', 'utf8');
const names = new Set();
for (const m of source.matchAll(/^\s*title:\s*"((?:[^"\\]|\\.)*)"/gm)) {
  names.add(m[1]);
  names.add(m[1].replace(/\s*\([^)]*\)/g, '').trim());
}
for (const [, list] of source.matchAll(/^\s*artist:\s*\[([^\]]*)\]/gm)) {
  for (const [, n] of list.matchAll(/"((?:[^"\\]|\\.)*)"/g)) names.add(n);
}
const protectedNames = [...names].filter((n) => n.length >= 4 && !/^[\d\W]+$/.test(n)).sort((a, b) => b.length - a.length);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nameRegex = new RegExp(`(?<![\\p{L}\\p{N}])(?:${protectedNames.map(escape).join('|')})(?![\\p{L}\\p{N}])`, 'gu');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// The free endpoint answers HTTP 429 when asked too fast: back off for longer and longer, then go on
async function google(text, to) {
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' + to + '&dt=t', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'q=' + encodeURIComponent(text),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      return json[0].map((part) => part[0]).join('');
    } catch (e) {
      if (attempt === 7) throw e;
      await wait(res429(e) ? 20000 * (attempt + 1) : 2000 * (attempt + 1));
    }
  }
}
const res429 = (e) => String(e.message).includes('429');

// One text: shield names, translate paragraph groups of ~1500 characters, restore names
async function translate(text, to) {
  const saved = [];
  const shielded = text.replace(nameRegex, (m) => {
    saved.push(m);
    return `QZ${saved.length - 1}ZQ`;
  });
  const paragraphs = shielded.split(/\n/);
  const chunks = [];
  let current = '';
  for (const p of paragraphs) {
    if (current && current.length + p.length > 1500) {
      chunks.push(current);
      current = p;
    } else {
      current = current ? current + '\n' + p : p;
    }
  }
  if (current) chunks.push(current);

  const out = [];
  for (const chunk of chunks) {
    out.push(chunk.trim() ? await google(chunk, to) : chunk);
    await wait(1500);
  }
  return out.join('\n').replace(/QZ\s*(\d+)\s*ZQ/gi, (m, i) => saved[Number(i)] ?? m);
}

let done = 0;
async function fill(holder, label, lang) {
  if (!holder.en || holder[lang]) return;
  try {
    holder[lang] = await translate(holder.en, lang);
    done++;
  } catch (e) {
    console.log(`${label} (${lang}): ${e.message}`);
  }
}

for (const [id, entry] of Object.entries(albumData)) {
  if (!entry.notes) continue;
  for (const lang of ['ru', 'az']) await fill(entry.notes, `album ${id}`, lang);
  writeFileSync(ALBUMS, JSON.stringify(albumData, null, 2) + '\n');
}
for (const [name, entry] of Object.entries(artistData)) {
  if (!entry.bio) continue;
  for (const lang of ['ru', 'az']) await fill(entry.bio, name, lang);
  writeFileSync(ARTISTS, JSON.stringify(artistData, null, 2) + '\n');
}
console.log(`${done} translations made`);
