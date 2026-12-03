// Downloads every VERIFIED question paper (from data/papers.json) into mirror/papers/<session>/ so it can be uploaded
// as a backup (GitHub Releases or Google Drive). Resumable; skips files already downloaded.
//   node mirror_papers.mjs --dry-run     show how many files and roughly how many MB, download nothing
//   node mirror_papers.mjs               download
//   node mirror_papers.mjs --session="June 2026"   only one session
import './_setup.mjs';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
const UA = 'Mozilla/5.0 (compatible; course-catalogue-builder; personal non-commercial)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DRY = process.argv.includes('--dry-run');
const only = (process.argv.find(a => a.startsWith('--session=')) || '').split('=')[1];

const data = JSON.parse(await readFile('data/papers.json', 'utf8'));
let papers = data.papers.filter(p => p.verified && (!only || p.session === only));
const status = JSON.parse(await readFile('data/link_status.json', 'utf8').catch(() => '{}'));
const estBytes = papers.reduce((a, p) => a + (status[p.url]?.bytes || 150000), 0);
console.log(`${papers.length} verified papers, about ${(estBytes / 1048576).toFixed(0)} MB`);
if (DRY) process.exit(0);

// stable, unique file names:  mirror/papers/<year>-<06|12>_<Mon YYYY>/<CODE>_<Mon YYYY>[ -2].pdf
const used = new Map();
const plan = papers.map(p => {
  const dir = path.join('mirror', 'papers', `${String(p.key).slice(0, 4)}-${String(p.key).slice(4)}_${p.session.replace(' ', '')}`);
  const base = `${p.code}_${p.session.replace(' ', '')}`;
  const k = `${dir}/${base}`; const n = (used.get(k) || 0) + 1; used.set(k, n);
  return { ...p, dir, file: path.join(dir, `${base}${n > 1 ? '-' + n : ''}.pdf`) };
});

let manifest = {};
try { manifest = JSON.parse(await readFile('data/mirror_manifest.json', 'utf8')); } catch { /* first run */ }
let done = 0, failed = [], i = 0;
async function one(p) {
  try { const s = await stat(p.file); if (s.size > 1000 && manifest[p.url]) return; } catch { /* not there yet */ }
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(p.url, { headers: { 'User-Agent': UA } });
      if (!r.ok) { await sleep(1000 * (t + 1)); continue; }
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.subarray(0, 5).toString() !== '%PDF-') { await sleep(1000 * (t + 1)); continue; }
      await mkdir(p.dir, { recursive: true }); await writeFile(p.file, buf);
      manifest[p.url] = { file: p.file.replace(/\\/g, '/'), bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex'),
        code: p.code, session: p.session, source: p.source, downloaded: new Date().toISOString() };
      return;
    } catch { await sleep(1000 * (t + 1)); }
  }
  failed.push(p.url);
}
await Promise.all([...Array(4)].map(async () => { while (i < plan.length) { const p = plan[i++]; await one(p); if (++done % 100 === 0) { console.log(`  ${done}/${plan.length}`); await writeFile('data/mirror_manifest.json', JSON.stringify(manifest)); } await sleep(80); } }));
await writeFile('data/mirror_manifest.json', JSON.stringify(manifest));
console.log(`\nDone. ${Object.keys(manifest).length} files in mirror/papers, ${failed.length} failed.`);
if (failed.length) { await writeFile('data/mirror_failed.txt', failed.join('\n')); console.log('Failed URLs listed in data/mirror_failed.txt - re-run to retry them.'); }
