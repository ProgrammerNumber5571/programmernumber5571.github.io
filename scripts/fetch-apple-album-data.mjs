// Looks up every album of the catalogue on Apple Music and saves what its page offers to
// src/data/appleAlbumData.json, keyed by the album's id in Albums.jsx:
//   appleId - the album's id on Apple Music (used to find preview clips)
//   notes - Apple's editorial "About" text: { en, ru } (ru only when Apple has its own Russian text)
//   video - the animated cover, if any: { square, squareFrame } (HLS .m3u8 URL and a still frame template)
// Albums that are not found on Apple Music, or have neither, are left out.
// Run it again after adding albums:  node scripts/fetch-apple-album-data.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const source = readFileSync('src/components/Albums.jsx', 'utf8');

// { id, title, artist } for every album object: the fields come in this order in the file
const albums = [];
for (const m of source.matchAll(/^\s{2}\{\s*\n\s*id:\s*(\d+),\s*\n\s*title:\s*"((?:[^"\\]|\\.)*)"[\s\S]*?\n\s*artist:\s*\[([^\]]*)\]/gm)) {
  const artists = [...m[3].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((a) => a[1]);
  albums.push({ id: Number(m[1]), title: m[2], artists });
}

const norm = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[^a-z0-9]+/g, '');
const UA = { 'User-Agent': 'Mozilla/5.0' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const pageData = async (url, lang) => {
  const html = await fetch(url, { headers: { ...UA, 'Accept-Language': lang } }).then((r) => r.text());
  const m = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/);
  return m ? JSON.parse(m[1]) : null;
};

const findKey = (node, key) => {
  if (!node || typeof node !== 'object') return undefined;
  if (key in node && node[key]) return node[key];
  for (const child of Object.values(node)) {
    const found = findKey(child, key);
    if (found) return found;
  }
  return undefined;
};

// Apple's notes use a little HTML (<i>, <b>, <br>): keep the words, drop the tags
const plain = (s) =>
  s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();

// The iTunes search index lags behind Apple Music (very new albums are missing), so when it has nothing the
// artist's own Apple Music page is searched: its shelves link to every album with its title.
const artistAlbums = new Map(); // artist name -> [{ title, url }]
async function albumsOfArtist(name) {
  if (artistAlbums.has(name)) return artistAlbums.get(name);
  const list = [];
  try {
    const res = await fetch(`https://itunes.apple.com/search?entity=musicArtist&limit=10&term=${encodeURIComponent(name)}`).then((r) => r.json());
    const artist = res.results.find((r) => norm(r.artistName) === norm(name));
    const page = artist && (await pageData(artist.artistLinkUrl.replace(/\?.*$/, ''), 'en'));
    (function walk(node) {
      if (!node || typeof node !== 'object') return;
      // a shelf item: { titleLinks: [{ title }], contentDescriptor: { kind: 'album', url } }
      const url = node.contentDescriptor?.kind === 'album' && node.contentDescriptor.url;
      const itemTitle = node.titleLinks?.[0]?.title;
      if (typeof itemTitle === 'string' && typeof url === 'string') {
        list.push({ title: itemTitle, url: url.replace(/\?.*$/, '') });
      }
      for (const child of Object.values(node)) walk(child);
    })(page);
  } catch {
    /* no fallback list */
  }
  artistAlbums.set(name, list);
  await wait(300);
  return list;
}

async function lookup({ title, artists }) {
  const term = `${artists[0]} ${title.replace(/\([^)]*\)/g, ' ')}`;
  const res = await fetch(`https://itunes.apple.com/search?entity=album&limit=25&term=${encodeURIComponent(term)}`).then((r) => r.json());
  const wanted = norm(title);
  const byArtist = res.results.filter((r) => artists.some((a) => norm(r.artistName).includes(norm(a)) || norm(a).includes(norm(r.artistName))));
  const hit =
    byArtist.find((r) => norm(r.collectionName) === wanted) ||
    byArtist.find((r) => norm(r.collectionName).startsWith(wanted));

  let url = hit?.collectionViewUrl.replace(/\?.*$/, '');
  if (!url) {
    const fromArtist = (await albumsOfArtist(artists[0])).find((a) => norm(a.title) === wanted);
    url = fromArtist?.url;
  }
  if (!url) return null;
  const page = await pageData(url, 'en');
  if (!page) return null;
  // appleId: lets the site look up the album's 30-second preview clips (iTunes lookup API)
  const entry = { appleId: url.match(/\/(\d+)$/)?.[1] };

  const en = findKey(page, 'paragraphText');
  if (typeof en === 'string') {
    entry.notes = { en: plain(en) };
    try {
      const ruPage = await pageData(url.replace('/us/', '/ru/'), 'ru');
      const ru = ruPage && findKey(ruPage, 'paragraphText');
      if (typeof ru === 'string' && plain(ru) !== entry.notes.en) entry.notes.ru = plain(ru);
    } catch {
      /* the English text is shown */
    }
  }

  const square = findKey(page, 'motionDetailSquare');
  if (square?.video) entry.video = { square: square.video, squareFrame: square.previewFrame?.url };

  return entry.appleId ? entry : null;
}

// translations made by translate-apple-texts.mjs survive a refresh while Apple's English text is unchanged
let previous = {};
try {
  previous = JSON.parse(readFileSync('src/data/appleAlbumData.json', 'utf8'));
} catch {
  /* first run */
}

const result = {};
let notFound = 0;
for (const album of albums) {
  try {
    const entry = await lookup(album);
    if (entry) {
      const old = previous[album.id]?.notes;
      if (entry.notes && old && old.en === entry.notes.en) {
        for (const lang of ['ru', 'az']) if (!entry.notes[lang] && old[lang]) entry.notes[lang] = old[lang];
      }
      result[album.id] = entry;
    }
    else notFound++;
  } catch (e) {
    console.log(`#${album.id} ${album.title}: ${e.message}`);
  }
  await wait(400);
}

mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/appleAlbumData.json', JSON.stringify(result, null, 2) + '\n');
const count = (f) => Object.values(result).filter(f).length;
console.log(
  `${albums.length} albums checked: ${count((e) => e.notes)} with Apple notes (${count((e) => e.notes?.ru)} in Russian), ` +
    `${count((e) => e.video)} with an animated cover, ${notFound} with nothing`
);
