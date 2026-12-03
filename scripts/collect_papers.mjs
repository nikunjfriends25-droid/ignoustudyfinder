// Collects every IGNOU term-end question-paper link (current site + archive back to 2010) and VERIFIES each one
// by requesting the first bytes and checking that a real PDF comes back. Only verified links should be shown on the site.
// Needs Node 18+. Run:  node collect_papers.mjs            (everything; resumable - safe to stop and run again)
//                       node collect_papers.mjs --current-only   (quick test: only the 4 newest sessions)
import './_setup.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const UA = 'Mozilla/5.0 (compatible; course-catalogue-builder; personal non-commercial)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CURRENT_ONLY = process.argv.includes('--current-only');
const RECHECK_AFTER_DAYS = 7;
const CONC = +(process.argv.find(a => a.startsWith('--conc=')) || '--conc=4').split('=')[1];

async function getText(url) {
  let status = 0;
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': UA } }); status = r.status; if (r.ok) return { text: await r.text(), url: r.url, status }; if (r.status === 404) break; }
    catch (e) { status = 0; }
    await sleep(1000 * (i + 1));
  }
  // IGNOU's Dec 2011 index links to doubled folders (".../December 2011/Question papers December 2011/SOMS/...")
  // that 404 while the real page sits one level up. Retry once with the repeated "Question paper(s) ..." segment removed.
  const parts = url.split('/'), qs = parts.map((p, i) => /^Question(%20|\s)*Papers?/i.test(decodeURIComponent(p)) ? i : -1).filter(i => i >= 0);
  if (status === 404 && qs.length > 1) { const alt = parts.filter((_, i) => i !== qs[1]).join('/'); const r = await getText(alt); if (r.text) return r; }
  return { text: null, url, status };
}
async function pool(items, n, fn) {
  let i = 0; await Promise.all([...Array(n)].map(async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
}
const pad3 = s => String(s).padStart(3, '0');
function normCode(file) {
  let b = decodeURIComponent(file).replace(/\.pdf$/i, '').toUpperCase().replace(/\s+/g, '');
  const m = b.match(/^([A-Z]+(?:-[A-Z]+)*?)-?0*(\d+)([A-Z()]*)$/);
  return m ? `${m[1]}-${pad3(m[2])}${m[3]}` : b;
}
const MONTH = { june: 6, december: 12, dec: 12, jun: 6 };
function sessionLabel(txt) {
  const m = txt.match(/(June|Jun|December|Dec)[\s_]*(20\d\d)/i); if (!m) return null;
  const mo = MONTH[m[1].toLowerCase()]; return { label: `${mo === 6 ? 'June' : 'Dec'} ${m[2]}`, key: Number(m[2]) * 100 + mo };
}
// HTML attribute values arrive entity-encoded: "BA-FD&amp;BA-FMP/BFD-007.pdf" must become "&" or the URL 404s.
const unent = v => v.replace(/&amp;/gi, '&').replace(/&#0?38;/g, '&').replace(/&#x26;/gi, '&');
const pdfLinks = (html, base) => {
  const out = new Set();
  for (const m of html.matchAll(/href\s*=\s*["']([^"']+?\.pdf)(?:[#?][^"']*)?["']/gi)) {
    try { out.add(new URL(unent(m[1]).replace(/\\/g, '/').trim(), base).href); } catch { /* skip */ }
  }
  return [...out];
};
const pageLinks = (html, base) => {
  const out = new Set();
  for (const m of html.matchAll(/href\s*=\s*["']([^"'#]+?\.html?)(?:#[^"']*)?["']/gi)) {
    try { const u = new URL(unent(m[1]).replace(/\\/g, '/').trim(), base); if (/ignou\.ac\.in$/.test(u.hostname)) out.add(u.href); } catch { /* skip */ }
  }
  return [...out];
};

const found = new Map();   // url -> {code, session, key, source}
const deadPages = [];
function add(url, session, source) {
  const file = url.split('/').pop();
  if (!found.has(url)) found.set(url, { code: normCode(file), file: decodeURIComponent(file), session: session.label, key: session.key, source, url });
}

// 1) Current site: four newest sessions
const CURRENT = [['June2026', 'June 2026'], ['Dec2025', 'Dec 2025'], ['June2025', 'June 2025'], ['Dec2024', 'Dec 2024']];
for (const [slug, label] of CURRENT) {
  const u = `https://www.ignou.ac.in/studentService/download/questionPapers/${slug}`;
  const r = await getText(u);
  if (!r.text) { deadPages.push({ session: label, url: u, status: r.status }); console.log(`! could not load ${label} (${r.status})`); continue; }
  const s = sessionLabel(label); const links = pdfLinks(r.text, r.url).filter(x => /\/viewFile\//i.test(x));
  links.forEach(l => add(l, s, 'current')); console.log(`${label}: ${links.length} paper links listed`);
}

// 2) Archive: every session page -> school pages -> PDF links
if (!CURRENT_ONLY) {
  const idx = await getText('https://webservices.ignou.ac.in/pre-question/');
  if (!idx.text) { console.log('! could not load archive index'); }
  else {
    // Session comes from the link URL itself (link text is unreliable: buttons, nested tags, typos).
    const sessions = [];
    for (const m of idx.text.matchAll(/href\s*=\s*"([^"]+\.html?)"/gi)) {
      const raw = decodeURIComponent(m[1]);
      if (/Entrance|studentService/i.test(raw)) continue;
      if (/[<>"]/.test(raw)) { deadPages.push({ session: 'unknown', url: m[1], status: 'malformed href on index' }); continue; }
      const href = new URL(m[1].replace(/\\/g, '/'), idx.url).href; const s = sessionLabel(raw);
      if (!s) { deadPages.push({ session: 'unlabelled', url: href, status: 'no session in URL (not crawled)' }); continue; }
      if (!sessions.some(x => x.label === s.label)) sessions.push({ ...s, href });
    }
    sessions.sort((a, b) => b.key - a.key);
    console.log(`Archive: ${sessions.length} session pages`);
    for (const s of sessions) {
      const sp = await getText(s.href);
      if (!sp.text) { deadPages.push({ session: s.label, url: s.href, status: sp.status }); console.log(`! ${s.label}: session page unavailable (${sp.status})`); continue; }
      pdfLinks(sp.text, sp.url).forEach(l => add(l, s, 'archive'));
      const subs = pageLinks(sp.text, sp.url).map(u => u.split('#')[0]).filter(u => u !== sp.url.split('#')[0]);
      const uniq = [...new Set(subs)];
      await pool(uniq, 4, async u => {
        const p = await getText(u);
        if (!p.text) { deadPages.push({ session: s.label, url: u, status: p.status }); return; }
        pdfLinks(p.text, p.url).forEach(l => add(l, s, 'archive'));
      });
      console.log(`  ${s.label}: ${[...found.values()].filter(x => x.session === s.label).length} paper links so far (${uniq.length} sub-pages)`);
    }
  }
}
console.log(`\n${found.size} distinct paper links found. Verifying each one (this is the slow part; safe to stop and re-run)...`);

// 3) Verify links: ask for the first bytes only and require a real PDF
await mkdir('data', { recursive: true });
let cache = {};
try { cache = JSON.parse(await readFile('data/link_status.json', 'utf8')); } catch { /* first run */ }
async function check(url) {
  let last = '';
  for (let t = 0; t < 3; t++) {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 30000);
      const r = await fetch(url, { headers: { 'User-Agent': UA, Range: 'bytes=0-1023' }, signal: ctl.signal });
      let head = Buffer.alloc(0);
      const total = Number((r.headers.get('content-range') || '').split('/')[1]) || Number(r.headers.get('content-length')) || null;
      if (r.body) { const rd = r.body.getReader(); const { value } = await rd.read(); if (value) head = Buffer.from(value); rd.cancel().catch(() => {}); }
      clearTimeout(to);
      if ([404, 403, 410].includes(r.status)) return { ok: false, status: r.status, reason: 'missing' };
      if (r.status === 200 || r.status === 206) {
        const isPdf = head.subarray(0, 5).toString() === '%PDF-';
        return { ok: isPdf, status: r.status, bytes: total, reason: isPdf ? '' : 'not-a-pdf' };
      }
      last = 'HTTP ' + r.status;
    } catch (e) { last = String(e.name || e); }
    await sleep(1000 * (t + 1));
  }
  return { ok: false, status: 0, reason: 'unreachable: ' + last };
}
const now = Date.now();
const todo = [...found.keys()].filter(u => { const c = cache[u]; return !c || !c.ok || (now - Date.parse(c.checked)) > RECHECK_AFTER_DAYS * 864e5; });
console.log(`${found.size - todo.length} already verified recently, ${todo.length} to check`);
let n = 0;
await pool(todo, CONC, async u => {
  cache[u] = { ...(await check(u)), checked: new Date().toISOString() };
  if (++n % 250 === 0) { console.log(`  checked ${n}/${todo.length}`); await writeFile('data/link_status.json', JSON.stringify(cache)); }
  await sleep(150);
});
await writeFile('data/link_status.json', JSON.stringify(cache));

// 4) Output: only what was found; each record carries its verification result
const papers = [...found.values()].map(p => ({ ...p, verified: !!cache[p.url]?.ok, check: cache[p.url] }))
  .sort((a, b) => a.code.localeCompare(b.code) || b.key - a.key);
await writeFile('data/papers.json', JSON.stringify({ generated: new Date().toISOString(), deadPages, papers }, null, 0));
const bySession = {};
for (const p of papers) { const s = (bySession[p.session] ||= { key: p.key, total: 0, ok: 0 }); s.total++; if (p.verified) s.ok++; }
const lines = Object.entries(bySession).sort((a, b) => b[1].key - a[1].key).map(([k, v]) => `${k.padEnd(10)} ${String(v.ok).padStart(5)} working / ${String(v.total).padStart(5)} listed  (${v.total - v.ok} broken)`);
const okTotal = papers.filter(p => p.verified).length;
const report = `Verified ${okTotal} working paper links out of ${papers.length} found.\n\n${lines.join('\n')}\n\nSession/school pages that would not load (${deadPages.length}):\n${deadPages.map(d => `  ${d.session}  ${d.status}  ${d.url}`).join('\n') || '  none'}\n`;
await writeFile('data/papers_report.txt', report);
console.log('\n' + report);
console.log('Files: data/papers.json, data/papers_report.txt, data/link_status.json');
