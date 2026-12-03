// Collects the IGNOU programme + course catalogue from www.ignou.ac.in (public pages) into data/*.json|csv
// Needs Node 18+ (no packages). Run:  node scrape_catalog.mjs
import './_setup.mjs';
import { writeFile, mkdir } from 'node:fs/promises';
const BASE = 'https://www.ignou.ac.in';
const UA = 'Mozilla/5.0 (compatible; course-catalogue-builder; personal non-commercial)';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(path) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(BASE + path, { headers: { 'User-Agent': UA } });
      if (r.ok) return await r.text();
      if (r.status === 404) return null;
    } catch (e) { /* retry */ }
    await sleep(1000 * (i + 1));
  }
  return null;
}

const strip = s => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ')
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|tr|h\d|ul|ol)>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#0?39;/g, "'").replace(/&[a-z]+;/g, ' ').replace(/[ \t\r\f]+/g, ' ').replace(/\n\s*/g, '\n').trim();
const LABELS = ['Introduction', 'Objective', 'Learner Target Group', 'Eligibility & Medium', 'Duration & Fee Structure', 'Job/Future Prospects', 'Programme Coordinator'];
const norm = s => s.toLowerCase().replace(/[^a-z]/g, '');

function parseProgramme(html0) {
  const html = html0.replace(/<!--[\s\S]*?-->/g, '');
  let cs = html.search(/<div class="box">/); if (cs < 0) cs = html.length;
  const head = html.slice(0, cs); const details = {};
  const re = /<h([123])[^>]*>([\s\S]*?)<\/h\1>/gi; let m; const marks = [];
  while ((m = re.exec(head))) marks.push({ t: strip(m[2]).replace(/\s+/g, ' '), s: m.index, e: re.lastIndex });
  for (let i = 0; i < marks.length; i++) {
    const lab = LABELS.find(l => norm(l) === norm(marks[i].t)); if (!lab) continue;
    const nxt = marks[i + 1] ? marks[i + 1].s : head.length;
    const lines = strip(head.slice(marks[i].e, nxt)).split('\n').map(x => x.trim())
      .filter(x => x && !LABELS.some(l => norm(l) === norm(x)) && !/^Courses?\s+Structure$/i.test(x));
    const txt = lines.join('\n').slice(0, 5000); if (txt) details[lab] = txt;
  }
  const courses = [];
  for (const ch of html.slice(cs).split('<div class="box">').slice(1)) {
    const h = ch.match(/<h5>([\s\S]*?)<\/h5>/); if (!h || !/Credits:/.test(ch)) continue;
    const t = strip(h[1]).replace(/\s+/g, ' ');
    const cm = t.match(/^([^:]{2,25}?)\s*:\s*(.*)$/);
    const cr = ch.match(/Credits:\s*<span>([^<]*)/);
    const pr = ch.match(/<br\s*\/?>\s*<span>([^<]*)<\/span>/);
    const rows = {};
    for (const r of ch.matchAll(/<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g)) {
      const k = strip(r[1]).replace(/:$/, ''); const v = strip(r[2]);
      if (v && !/^Course (Title|Code)$/.test(k)) rows[k] = v.slice(0, 1500);
    }
    courses.push({ code: cm ? cm[1].trim() : '', title: cm ? cm[2].trim() : t, credits: cr ? cr[1].trim() : '',
      period: pr ? pr[1].trim() : '', type: rows['Course Type (Credit)'] || '', extra: rows });
  }
  return { details, courses };
}

async function pool(items, n, fn) {
  let i = 0; await Promise.all([...Array(n)].map(async () => { while (i < items.length) { const k = i++; await fn(items[k], k); await sleep(150); } }));
}

const csv = rows => rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`).join(',')).join('\r\n');

const home = await get('/pages/25');
if (!home) { console.error('Could not reach ignou.ac.in/pages/25'); process.exit(1); }
const schools = []; const seen = new Set();
for (const m of home.matchAll(/<a[^>]+href="(?:\/?pages\/)?(\d+)"[^>]*>([\s\S]*?)<\/a>/g)) {
  const name = strip(m[2]).replace(/\s+/g, ' ');
  if (/^School of/i.test(name) && !seen.has(m[1])) { seen.add(m[1]); schools.push({ id: m[1], name, programmes: [] }); }
}
console.log(`${schools.length} schools`);
if (!schools.length) { console.error('No schools found - the page layout may have changed. Nothing written.'); process.exit(1); }
await pool(schools, 4, async s => {
  const h = await get('/pages/' + s.id); if (!h) { console.log('FAILED school', s.name); return; }
  const seenP = new Set();
  for (const m of h.matchAll(/<a[^>]+href="(\/schools\/programme\/[^"#?]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const code = decodeURIComponent(m[1].split('/').pop()); if (seenP.has(code)) continue; seenP.add(code);
    s.programmes.push({ code, name: strip(m[2]).replace(/\s+/g, ' '), url: BASE + m[1] });
  }
});
const all = schools.flatMap(s => s.programmes.map(p => ({ s, p })));
console.log(`${all.length} programmes - fetching pages (a few minutes)...`);
let done = 0, failed = [];
await pool(all, 4, async ({ s, p }) => {
  const h = await get(p.url.replace(BASE, ''));
  if (!h) { failed.push(p.code); return; }
  Object.assign(p, parseProgramme(h));
  if (++done % 50 === 0) console.log(`  ${done}/${all.length}`);
});
await mkdir('data', { recursive: true });
const catalog = { collected: new Date().toISOString(), source: BASE, schools };
await writeFile('data/catalog.json', JSON.stringify(catalog, null, 1));
await writeFile('data/programmes.csv', '﻿' + csv([
  ['school', 'programme_code', 'programme_name', 'url', 'course_count', 'eligibility', 'duration_fees', 'intro'],
  ...all.map(({ s, p }) => [s.name, p.code, p.name, p.url, (p.courses || []).length, p.details?.['Eligibility & Medium'], p.details?.['Duration & Fee Structure'], p.details?.Introduction])]));
await writeFile('data/courses.csv', '﻿' + csv([
  ['school', 'programme_code', 'programme_name', 'period', 'course_code', 'course_title', 'credits', 'type'],
  ...all.flatMap(({ s, p }) => (p.courses || []).map(c => [s.name, p.code, p.name, c.period, c.code, c.title, c.credits, c.type]))]));
const nCourses = all.reduce((a, { p }) => a + (p.courses || []).length, 0);
console.log(`\nDone: ${schools.length} schools, ${all.length} programmes, ${nCourses} course entries.`);
if (failed.length) console.log('Failed pages:', failed.join(', '));
console.log('Files: data/catalog.json, data/programmes.csv, data/courses.csv');
