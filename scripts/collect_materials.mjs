// Crawl eGyanKosh (IGNOU SLM) and verify every PDF/ZIP link.  Node 18+, no deps.
//   node collect_materials.mjs --school=17        (test: one school, e.g. SOGDS)
//   node collect_materials.mjs                    (everything; resumable, re-run if it stops)
//   node collect_materials.mjs --verify-only      (re-check links from a finished crawl)
//   node collect_materials.mjs --snapshot         (publish what an unfinished crawl has found so far)
//   options: --minutes=N (stop after N minutes with everything saved; run again to go on)  --conc=3  --delay=300  --no-verify
import './_setup.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
const BASE = 'https://egyankosh.ac.in';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const ONLY = opt('school', null), CONC = +opt('conc', 3), DELAY = +opt('delay', 300);
const MINUTES = +opt('minutes', 0);
const VERIFY_ONLY = args.includes('--verify-only'), NO_VERIFY = args.includes('--no-verify');
fs.mkdirSync('data', { recursive: true });
const STATE = ONLY ? `data/materials_state_${ONLY}.json` : 'data/materials_state.json';
const OUT = ONLY ? `data/materials_${ONLY}.json` : 'data/materials.json.gz';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ent = s => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
const txt = s => ent(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

let st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { visited: {}, queue: [], items: {}, errors: {}, links: {} };
for (const k of Object.keys(st.errors)) { delete st.visited[k]; st.queue.push({ h: k, p: (st.errp || {})[k] || [] }); } st.errors = {}; st.errp = st.errp || {};
for (const j of st.live || []) { delete st.visited[j.h]; st.queue.unshift(j); } // pages that were mid-request when the last run was killed
const inflight = new Map();
const save = () => { st.live = [...inflight.values()]; fs.writeFileSync(STATE + '.tmp', JSON.stringify(st)); try { fs.renameSync(STATE + '.tmp', STATE); } catch (e) { console.log('save postponed:', e.code); } }; // Windows refuses while another process reads the file

// eGyanKosh's whole address sometimes disappears for hours. That says nothing about a page or file, so wait for it.
let told = 0, gone = 0, failed = 0;
const siteGone = async e => {
  if (!/EAI_AGAIN|ENOTFOUND/.test(e.cause?.code)) return false;
  if (Date.now() - told > 600000) { told = Date.now(); console.log(new Date().toISOString(), 'eGyanKosh address not found; waiting'); }
  gone ||= Date.now(); if (MINUTES && Date.now() - gone > 600000) finish('eGyanKosh has been offline for 10 minutes');
  await sleep(60000); return true;
};

async function get(path, tries = 5) {
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(BASE + path, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000), redirect: 'follow' });
      gone = 0; if (r.status === 404) return { status: 404, html: '' };
      if (r.status >= 500 || r.status === 429 || r.status === 403) throw new Error('HTTP ' + r.status);
      return { status: r.status, html: await r.text() };
    } catch (e) { if (await siteGone(e)) { i--; continue; } if (i === tries) return { status: 0, html: '', err: String(e) + ' | ' + (e.cause ? (e.cause.code || '') + ' ' + (e.cause.message || e.cause) : '') }; await sleep(1500 * i * i); }
  }
}

// Children come ONLY from DSpace's own listings: sub-community/collection headings (h4.list-group-item-heading)
// and the collection item table (td headers="t2"). Never from sidebars, facets or an item's
// "Appears in Collections" row (that is what leaked school 17 into other schools before).
function parse(html) {
  const bcBlock = (html.match(/<(ul|ol)[^>]*class="[^"]*breadcrumb[^"]*"[^>]*>([\s\S]*?)<\/\1>/i) || [, '', ''])[2];
  const crumbs = [...bcBlock.matchAll(/<a[^>]+href="\/handle\/123456789\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => ({ id: m[1], t: txt(m[2]) }));
  const title = txt((html.match(/<title>([\s\S]*?)<\/title>/i) || [, ''])[1]).replace(/^eGyanKosh:\s*/, '');
  const isItem = /class="table itemDisplayTable"/.test(html);
  const files = isItem ? [...new Set([...html.matchAll(/href="(\/bitstream\/123456789\/\d+\/\d+\/[^"?#]+)"/g)].map(m => ent(m[1])))] : [];
  const kids = new Map();
  if (!isItem) {
    const re = /<h4 class="list-group-item-heading"><a href="\/handle\/123456789\/(\d+)">([\s\S]*?)<\/a>|<td headers="t2"[^>]*>(?:<strong>)?<a href="\/handle\/123456789\/(\d+)">([\s\S]*?)<\/a>/g;
    for (const m of html.matchAll(re)) { const id = m[1] || m[3], t = txt(m[2] || m[4]); if (t && !kids.has(id)) kids.set(id, t); }
  }
  const nav = (html.match(/<div class="prev-next-links">([\s\S]*?)<\/div>/) || [, ''])[1];
  const pages = [...new Set([...nav.matchAll(/href="([^"]*offset=\d+[^"]*)"/g)].map(m => ent(m[1])))];
  const rng = html.match(/Items[^:]*:\s*\d+ to \d+ of (\d+)/); // collection listing total, for completeness checks
  return { crumbs, title, isItem, files, kids, pages, listed: rng ? +rng[1] : null };
}

async function crawl() {
  if (!st.queue.length && !Object.keys(st.visited).length) {
    if (ONLY) st.queue.push({ h: `/handle/123456789/${ONLY}`, p: [] });
    else {
      const r = await get('/handle/123456789/1'); const p = parse(r.html);
      for (const [id, t] of p.kids) if (/^\d+\.\s/.test(t)) st.queue.push({ h: `/handle/123456789/${id}`, p: [t] });
      console.log('Schools found:', st.queue.length);
    }
  }
  let done = 0, active = 0, lastSave = Date.now();
  await new Promise(resolve => {
    const pump = () => {
      while (active < CONC && st.queue.length) {
        const job = st.queue.shift(); const key = job.h;
        if (st.visited[key]) continue; st.visited[key] = 1; inflight.set(key, job); active++;
        (async () => {
          await sleep(DELAY);
          const r = await get(job.h);
          if (r.status) failed = 0; else if (++failed >= 30 && MINUTES) finish('30 pages in a row did not load');
          if (!r.status || r.status >= 400) { st.errors[key] = r.err || r.status; st.errp[key] = job.p; }
          else {
            const p = parse(r.html); const id = job.h.match(/handle\/123456789\/(\d+)/)[1];
            if (p.isItem) {
              st.items[id] = { handle: id, title: p.title, path: job.p, files: p.files.map(f => ({ url: BASE + f, name: decodeURIComponent(f.split('/').pop()) })) };
            } else {
              if (p.listed != null && !/offset=/.test(job.h)) (st.listed ||= {})[id] = p.listed;
              for (const [kid, t] of p.kids) { const kp = [...job.p, t]; ((st.paths ||= {})[kid] ||= []).push(kp); if (!st.visited[`/handle/123456789/${kid}`]) st.queue.push({ h: `/handle/123456789/${kid}`, p: kp }); } // every path an item is mapped under
              for (const pg of p.pages) if (!st.visited[pg]) st.queue.push({ h: pg.startsWith('/') ? pg : '/' + pg, p: job.p });
            }
          }
          done++; active--; inflight.delete(key);
          if (done % 25 === 0) console.log(`pages ${done} | queue ${st.queue.length} | items ${Object.keys(st.items).length} | errors ${Object.keys(st.errors).length}`);
          if (Date.now() - lastSave > 15000) { save(); lastSave = Date.now(); }
          pump();
        })();
      }
      if (!active && !st.queue.length) resolve();
    };
    pump();
  });
  save();
}

async function check(url) {
  for (let i = 1; i <= 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Range: 'bytes=0-1023' }, signal: AbortSignal.timeout(45000) });
      if (r.status === 404 || r.status === 410) return { ok: false, why: 'HTTP ' + r.status };
      if (r.status !== 200 && r.status !== 206) throw new Error('HTTP ' + r.status);
      const b = Buffer.from(await r.arrayBuffer());
      if (!b.length) return { ok: false, why: 'empty' };
      const head = b.subarray(0, 5).toString('latin1');
      const ext = url.split('.').pop().toLowerCase();
      const ok = ext === 'pdf' ? head === '%PDF-' : ext === 'zip' ? head.startsWith('PK') : ext === 'rar' ? head.startsWith('Rar!') : !/^\s*<(!doctype|html)/i.test(b.toString('latin1', 0, 64));
      return ok ? { ok: true, size: +(r.headers.get('content-range') || '').split('/')[1] || +r.headers.get('content-length') || null } : { ok: false, why: 'not-a-' + ext };
    } catch (e) { if (await siteGone(e)) { i--; continue; } if (i === 3) return { ok: false, why: String(e).slice(0, 60) }; await sleep(2000 * i); }
  }
}

async function verify() {
  const all = Object.values(st.items).flatMap(i => i.files.map(f => f.url));
  const todo = all.filter(u => !st.links[u] || /error|HTTP (403|429|5)/i.test(st.links[u].why || '')); // a server hiccup is checked again
  console.log(`Verifying ${todo.length} of ${all.length} file links...`);
  let i = 0, n = 0, last = Date.now();
  await Promise.all(Array.from({ length: CONC + 2 }, async () => {
    while (i < todo.length) {
      const u = todo[i++]; st.links[u] = { ...(await check(u)), at: new Date().toISOString() }; await sleep(100);
      if (++n % 50 === 0) console.log(`verified ${n}/${todo.length}`);
      if (Date.now() - last > 15000) { save(); last = Date.now(); }
    }
  }));
  save();
}

const SNAP = args.includes('--snapshot');
// Writes what is known so far. partial: true until every page is read and every file checked.
function write(partial) {
  const items = Object.values(st.items).map(({ path, ...it }) => ({ ...it, paths: (st.paths || {})[it.handle] || [path], files: it.files.map(f => ({ ...f, ...(st.links[f.url] || { ok: null }) })) }));
  const files = items.flatMap(i => i.files), good = files.filter(f => f.ok).length;
  const json = JSON.stringify({ generated: new Date().toISOString(), partial, items, listed: st.listed || {}, errors: st.errors });
  fs.writeFileSync(OUT, OUT.endsWith('.gz') ? zlib.gzipSync(json, { level: 9 }) : json);
  console.log(`
${partial ? 'So far' : 'Done'}: ${items.length} items, ${files.length} files, ${good} verified working, ${files.filter(f => f.ok === null).length} not checked yet, ${st.queue.length} pages queued, ${Object.keys(st.errors).length} pages failed.
Wrote ${OUT}`);
}
function finish(why) { console.log('Stopping:', why); save(); write(true); process.exit(0); }
if (MINUTES) setTimeout(() => finish(`${MINUTES} minutes used`), MINUTES * 60000).unref();
if (!VERIFY_ONLY && !SNAP) await crawl();
if (!NO_VERIFY && !SNAP) await verify();
write(SNAP || NO_VERIFY || Object.keys(st.errors).length > 50);
