// Which IGNOU / eGyanKosh files have a copy on the Internet Archive's Wayback Machine (asked once per folder through its
// public CDX index, not per file). The site offers that copy as "Archived copy" when IGNOU's own server is down.
//   node scripts/collect_archive.mjs [--sample=40]   -> data/archive.json.gz { checked, copies: { url: [timestamp, originalUrl] } }
// --sample=N also opens N random copies and reports how many are real files.
import './_setup.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { check } from './_check.mjs';

const SAMPLE = +(process.argv.find(a => a.startsWith('--sample=')) || '=0').split('=')[1];
const gz = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
// same file however it is written: scheme, www, port, letter case and %-escapes do not matter
const key = u => { let s = u.replace(/^https?:\/\/(www\.)?/i, '').replace(/^([^/:]+):\d+/, '$1'); try { s = decodeURIComponent(s); } catch { /* keep as is */ } return s.toLowerCase().replace(/\+/g, ' '); };

const best = new Map();
for (const [prefix, min] of [['egyankosh.ac.in/bitstream/', 10000], ['webservices.ignou.ac.in/pre-question/', 10000], ['www.ignou.ac.in/viewFile/', 0]]) {
  const q = new URLSearchParams([['url', prefix], ['matchType', 'prefix'], ['filter', 'statuscode:200'], ['filter', '!mimetype:text/.*'], ['fl', 'original,timestamp,length']]);
  let text = '';
  for (let i = 1; i <= (min ? 4 : 1) && !text; i++) {
    try { const r = await fetch('https://web.archive.org/cdx/search/cdx?' + q, { signal: AbortSignal.timeout(400000) }); if (r.ok) text = await r.text(); } catch (e) { console.log('retry', prefix, e.name); }
    if (!text) await new Promise(r => setTimeout(r, 15000 * i));
  }
  const rows = text.trim().split('\n').map(l => l.split(' ')).filter(r => r.length === 3);
  if (rows.length < min) throw new Error(`Wayback index for ${prefix} looks incomplete (${rows.length} rows); keeping the previous data`);
  for (const [orig, ts, len] of rows) {
    if (+len < 1500) continue; // IGNOU's empty "PDFs" were archived too
    const k = key(orig), b = best.get(k);
    if (!b || ts > b[0]) best.set(k, [ts, orig]); // newest real copy
  }
  console.log(prefix, rows.length, 'captures');
}

const sets = { papers: JSON.parse(fs.readFileSync('data/papers.json', 'utf8')).papers.map(p => p.url), materials: gz('data/materials.json.gz').items.flatMap(i => i.files.map(f => f.url)) };
const copies = {};
for (const [name, urls] of Object.entries(sets)) {
  const u = [...new Set(urls)]; let n = 0;
  for (const x of u) { const b = best.get(key(x)); if (b) { copies[x] = b; n++; } }
  console.log(`${name}: ${n} of ${u.length} have an archived copy (${(100 * n / u.length).toFixed(1)}%)`);
}
fs.writeFileSync('data/archive.json.gz', zlib.gzipSync(JSON.stringify({ checked: new Date().toISOString().slice(0, 10), copies }), { level: 9 }));

if (SAMPLE) {
  const all = Object.entries(copies), why = {}; let ok = 0;
  for (let i = 0; i < SAMPLE; i++) {
    const [u, [ts, orig]] = all[Math.floor(i * all.length / SAMPLE)], r = await check(`https://web.archive.org/web/${ts}id_/${orig}`);
    if (r.ok) ok++; else { why[r.why] = (why[r.why] || 0) + 1; console.log('bad', r.why, u, ts); }
    await new Promise(r => setTimeout(r, 1500));
  }
  console.log(`sample: ${ok} of ${SAMPLE} archived copies are real files`, why);
}
