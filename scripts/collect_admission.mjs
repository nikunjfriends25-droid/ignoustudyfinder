// Where each programme can be studied, from IGNOU's own admission portal (SAMARTH):
// https://ignouadmission.samarth.edu.in/index.php/site/programmes -> one public "programme detail" page per programme,
// each with an official "Regional & Study Centre Details" table (the centres an applicant can choose), plus the
// portal's own eligibility, fee, duration and medium.
//   node scripts/collect_admission.mjs  -> data/admission.json
import './_setup.mjs';
import fs from 'node:fs';
import { UA } from './_check.mjs';

const BASE = 'https://ignouadmission.samarth.edu.in';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ent = s => s.replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const txt = s => ent(String(s).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const get = async (u, tries = 4) => { for (let i = 1; i <= tries; i++) { try { const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) }); if (r.ok) return await r.text(); } catch { /* retry */ } await sleep(2000 * i); } return null; };

const list = await get(BASE + '/index.php/site/programmes');
if (!list) throw new Error('could not load the SAMARTH programme list');
const ids = [...new Set([...list.matchAll(/programme-detail\?id=([0-9a-f]+)/g)].map(m => m[1]))];
console.log(`${ids.length} programme pages listed on SAMARTH`);

const field = (h, label) => { const m = h.match(new RegExp(`>\\s*${label}\\s*<[\\s\\S]*?<(?:td|div|p|span)[^>]*>([\\s\\S]*?)</(?:td|div|p|span)>`, 'i')); return m ? txt(m[1]) : ''; };
const out = [];
let i = 0;
await Promise.all([0, 1].map(async () => {
  while (i < ids.length) {
    const id = ids[i++];
    const h = await get(`${BASE}/index.php/site/programme-detail?id=${id}`);
    await sleep(500);
    if (!h) { out.push({ id, error: 'did not load' }); continue; }
    const head = txt((h.match(/<h\d[^>]*>\s*([A-Z0-9_()\-]+\s*:[\s\S]*?)<\/h\d>/) || [])[1] || '');
    const [code, ...rest] = head.split(':');
    const tbl = (h.match(/Regional\s*(?:&amp;|&)\s*Study Centre Details[\s\S]*?<table[^>]*>([\s\S]*?)<\/table>/i) || [])[1] || '';
    let lastRc = '';
    const centres = [...tbl.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => txt(c[1]))).filter(r => r.length).map(r => {
      const rc = r.length > 1 ? r[0] : lastRc; lastRc = rc; const lsc = r[r.length - 1];
      const lm = lsc.match(/^\s*([0-9A-Z]{3,6})\s*:\s*(.*)$/);
      return { rc, lsc_code: lm ? lm[1] : '', lsc: (lm ? lm[2] : lsc).trim() };
    });
    out.push({ id, code: code.trim(), name: rest.join(':').trim(), type: field(h, 'Programme Type'), mode: field(h, 'Mode'), duration: field(h, 'Duration'), medium: field(h, 'Medium'), eligibility: field(h, 'Eligibility'), fee: field(h, 'Fee Structure'), centres, source_url: `${BASE}/index.php/site/programme-detail?id=${id}` });
    if (out.length % 25 === 0) console.log(`  ${out.length}/${ids.length}`);
  }
}));
if (out.filter(p => p.error).length > ids.length * 0.1 || ids.length < 100) throw new Error('too many programme pages failed; keeping the previous data');
out.sort((a, b) => (a.code || '').localeCompare(b.code || ''));
fs.writeFileSync('data/admission.json', JSON.stringify({ source: BASE + '/index.php/site/programmes', retrieved_at: new Date().toISOString().slice(0, 10), programmes: out }, null, 1));
const withC = out.filter(p => p.centres?.length);
console.log(`${out.length} programmes read; ${withC.length} list centres; ${out.filter(p => p.error).length} failed; ${new Set(withC.flatMap(p => p.centres.map(c => c.rc))).size} distinct RCs; ${new Set(withC.flatMap(p => p.centres.map(c => c.lsc_code))).size} distinct study centres.`);
