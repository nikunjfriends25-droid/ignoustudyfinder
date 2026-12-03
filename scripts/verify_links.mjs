// Weekly re-check of every known link (papers + materials), no re-crawl.
// Writes data/status.json: { checked: <date>, links: { url: [ok 0|1, bytes|null, reason, date?] } }
// One global date + sorted keys; a link this run did not reach keeps its old result with its own date and goes first next time.
//   node scripts/verify_links.mjs [--conc=4] [--limit=N] [--minutes=N]
import './_setup.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { check } from './_check.mjs';

const arg = (k, d) => +(process.argv.find(a => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1];
const CONC = arg('conc', 4), LIMIT = arg('limit', 0), MINUTES = arg('minutes', 0);
const urls = new Set();
if (fs.existsSync('data/papers.json')) for (const p of JSON.parse(fs.readFileSync('data/papers.json', 'utf8')).papers) urls.add(p.url);
if (fs.existsSync('data/materials.json.gz')) for (const it of JSON.parse(zlib.gunzipSync(fs.readFileSync('data/materials.json.gz'))).items) for (const x of it.files) urls.add(x.url);
for (const f of fs.readdirSync('data').filter(f => /^materials_\d+\.json$/.test(f))) for (const it of JSON.parse(fs.readFileSync('data/' + f, 'utf8')).items) for (const x of it.files) urls.add(x.url);
const old = fs.existsSync('data/status.json') ? JSON.parse(fs.readFileSync('data/status.json', 'utf8')) : { links: {} }, prev = old.links;
const last = u => prev[u] ? prev[u][3] || old.checked : '';
const todo = [...urls].sort((a, b) => last(a).localeCompare(last(b))).slice(0, LIMIT || undefined); // longest-unchecked first
console.log(`Checking ${todo.length} links, concurrency ${CONC}...`);
const out = {}; let i = 0, n = 0;
const t0 = Date.now();
await Promise.all(Array.from({ length: CONC }, async () => {
  while (i < todo.length && !(MINUTES && Date.now() - t0 > MINUTES * 60000)) {
    const u = todo[i++]; const r = await check(u);
    out[u] = [r.ok ? 1 : 0, r.size ?? null, r.why || ''];
    if (++n % 1000 === 0) console.log(`  ${n}/${todo.length}  ${((Date.now() - t0) / 60000).toFixed(1)} min`);
    await new Promise(r => setTimeout(r, 150));
  }
}));
const res = Object.values(out), ok = res.filter(v => v[0]).length, today = new Date().toISOString().slice(0, 10);
const flips = Object.keys(out).filter(u => prev[u] && prev[u][0] !== out[u][0]), up = flips.filter(u => out[u][0]).length, down = flips.length - up;
let summary = `Link check ${today}: ${ok} working of ${n} checked (${(100 * ok / n).toFixed(1)}%), ${urls.size} links in all. Changed since last check: ${flips.length} (${up} recovered, ${down} newly broken).`;
// Normally about 98% work. Far fewer means IGNOU is down or is refusing this machine, not that the files are gone: keep the old results.
const trust = ok / n >= 0.8;
if (trust) {
  for (const u of urls) if (!out[u] && prev[u]) out[u] = [...prev[u].slice(0, 3), last(u)];
  fs.writeFileSync('data/status.json', JSON.stringify({ checked: today, links: Object.fromEntries(Object.keys(out).sort().map(k => [k, out[k]])) }).replace(/\],"/g, '],\n"'));
} else summary += ' Too few to trust, so the previous results were kept.';
console.log(summary);
fs.writeFileSync('data/status_summary.txt', summary + '\n');
// Exit code 2 = results not trusted, or more than 5% of links newly broken; the Action opens an issue.
if (!trust || (down - up) / n > 0.05) process.exitCode = 2;
