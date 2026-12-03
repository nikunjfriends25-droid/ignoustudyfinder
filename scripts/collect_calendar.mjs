// Student calendar from IGNOU's own announcements (https://www.ignou.ac.in/announcements/0?nav=6).
// Keeps student-relevant notices and reads every date with its meaning (opens / last date / extended / exam),
// always storing the exact source sentence and link, so the page can quote IGNOU instead of paraphrasing.
//   node scripts/collect_calendar.mjs   -> data/calendar.json (merged with earlier runs, nothing dropped)
import './_setup.mjs';
import fs from 'node:fs';
import { UA } from './_check.mjs';

const SRC = 'https://www.ignou.ac.in/announcements/0?nav=6';
const ent = s => s.replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&nbsp;/g, ' ').replace(/&ndash;|&mdash;/g, '-').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
const txt = s => ent(s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<br\s*\/?>|<\/p>|<\/li>|<\/div>/gi, '. ').replace(/<[^>]+>/g, ' ')).replace(/�/g, "'").replace(/\s+/g, ' ').trim();

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const iso = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 2020 && y <= 2035) ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
const M = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const ORD = '(?:st|nd|rd|th)?';
// Every date in a sentence, with ranges ("08-17 December, 2026", "08 to 17 December 2026") as start/end.
function dates(s) {
  const out = [];
  const push = (d, i, range) => d && out.push({ d, i, range });
  for (const m of s.matchAll(new RegExp(`\\b(\\d{1,2})${ORD}\\s*(?:-|to|–)\\s*(\\d{1,2})${ORD}\\s+${M}[,.]?\\s*(\\d{4})`, 'gi'))) { const mo = MON[m[3].slice(0, 3).toLowerCase()]; push(iso(+m[4], mo, +m[1]), m.index, 'start'); push(iso(+m[4], mo, +m[2]), m.index, 'end'); }
  for (const m of s.matchAll(new RegExp(`\\b(\\d{1,2})${ORD}(?:\\s+of)?[\\s.-]*${M}[,.\\s-]*(\\d{4})`, 'gi'))) push(iso(+m[3], MON[m[2].slice(0, 3).toLowerCase()], +m[1]), m.index);
  for (const m of s.matchAll(new RegExp(`\\b${M}\\s+(\\d{1,2})${ORD},?\\s*(\\d{4})`, 'gi'))) push(iso(+m[3], MON[m[1].slice(0, 3).toLowerCase()], +m[2]), m.index);
  for (const m of s.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d\d)\b/g)) push(iso(+m[3], +m[2], +m[1]), m.index);
  const seen = new Set(); return out.filter(x => !seen.has(x.d + x.range) && seen.add(x.d + x.range)).sort((a, b) => a.i - b.i);
}
const kindOf = (before, range) => {
  if (/extend/i.test(before)) return 'extended';
  if (/last date|till|up ?to|on or before|deadline|clos|end(s|ing)? on|latest by/i.test(before) || range === 'end') return 'last date';
  if (/commenc|start|begin|open|from|w\.e\.f/i.test(before) || range === 'start') return 'opens';
  if (/exam|examination|\btee\b|test/i.test(before)) return 'exam';
  return 'date';
};
const CATS = [
  ['Re-registration', /re-?registration/i],
  ['Admission', /\badmission|fresh registration|apply for/i],
  ['Assignments', /assignment/i],
  ['Exam form', /exam(ination)? form|examination fee/i],
  ['Hall ticket', /hall ticket|admit card/i],
  ['Date sheet', /date ?sheet|schedule of (term|practical)/i],
  ['Exams', /term[- ]end|\btee\b|practical exam|examination/i],
  ['Results', /result|grade card|marks/i],
  ['Entrance test', /entrance|\bopenmat\b|\bbed\b|ph\.?d/i],
];
const STUDENT_DIV = /\b(SED|SRD|SSC|RSD|MPDD)\b/;

// --- PDFs: downloaded to a temp folder, read with pdftotext, deleted. Nothing is kept or re-hosted. ---
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
const RECENT = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ignou-cal-'));
let pdfReads = 0;
const pdfCache = fs.existsSync('data/calendar_pdf_cache.json') ? JSON.parse(fs.readFileSync('data/calendar_pdf_cache.json', 'utf8')) : {};
function pdfText(url) {
  if (pdfCache[url] !== undefined) return pdfCache[url];
  const f = path.join(TMP, 'n.pdf');
  try {
    execFileSync('curl', ['-s', '-L', '-m', '90', '-A', UA, '-o', f, encodeURI(decodeURI(url))]);
    if (fs.readFileSync(f).subarray(0, 5).toString() !== '%PDF-') return (pdfCache[url] = '');
    pdfReads++;
    return (pdfCache[url] = execFileSync('pdftotext', ['-layout', f, '-'], { maxBuffer: 64 << 20 }).toString('utf8').slice(0, 400000));
  } catch { return ''; } finally { fs.rmSync(f, { force: true }); }
}
// Per-course exam dates come only from the PDF's real table cells (scripts/datesheet_cells.py, pdfplumber). Reading the
// text layout guessed wrong rows for labels placed at the top or bottom of their block, so there is no text fallback:
// without pdfplumber the calendar just has no per-course dates.
const PY = ['.venv/Scripts/python.exe', '.venv/bin/python', 'python3', 'python'].find(p => { try { execFileSync(p, ['-c', 'import pdfplumber'], { stdio: 'ignore' }); return true; } catch { return false; } });
function cellsSchedule(url) {
  const key = url + '#cells';
  if (pdfCache[key] !== undefined) return pdfCache[key];
  if (!PY) return null;
  const f = path.join(TMP, 'ds.pdf');
  try {
    execFileSync('curl', ['-s', '-L', '-m', '90', '-A', UA, '-o', f, encodeURI(decodeURI(url))]);
    const byDate = JSON.parse(execFileSync(PY, ['-I', 'scripts/datesheet_cells.py', f], { maxBuffer: 64 << 20 }).toString());
    const out = {};
    for (const [d, s] of Object.entries(byDate)) for (const ses of ['M', 'E', '']) for (const c of s[ses] || []) (out[c] ||= []).push([d, ses]);
    return (pdfCache[key] = out);
  } catch (e) { console.log('cells failed for', url, String(e).slice(0, 120)); return null; } finally { fs.rmSync(f, { force: true }); }
}
function pdfEvents(url, cat, posted) {
  const t = pdfText(url); if (!t) return [];
  const lines = t.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (cat === 'Date sheet') { // a date sheet: the exam period is its first to last date
    // skip the letter's own date ("Dated: 30.11.2026", a lone "30th November, 2026" line) and anything before the notice was posted
    // exam rows carry course codes ("MST011/ MFN001/"): only their dates count, never the letter's own "Dated:" line
    const CODE = /\b[A-Z]{2,6}-?\d{2,3}[A-Z]?\b/;
    const clean = lines.map(l => l.replace(/\bdated\b\s*:?\s*[\d./-]+/ig, ' ')); // drop only the letter's "Dated: 01.12.2026"
    const rowDates = clean.filter(l => CODE.test(l) || /date\s*&\s*day/i.test(l)).flatMap(l => dates(l).map(x => x.d)).sort();
    const allDates = clean.filter(l => !/^\s*\d{1,2}(st|nd|rd|th)?\s+\w+,?\s+\d{4}\s*$/.test(l)).flatMap(l => dates(l).map(x => x.d)).sort();
    const ds = rowDates.length ? [rowDates[0], allDates[allDates.length - 1]] : [];
    if (ds.length < 2) return [];
    // the actual exam days: every date the sheet schedules between its first and last exam (not every calendar day)
    const days = [...new Set(allDates.filter(d => d >= ds[0] && d <= ds[1]))];
    const schedule = cellsSchedule(url);
    return [{ date: ds[0], kind: 'exams start', days, schedule, quote: `Date sheet: first exam on ${ds[0]}, last on ${ds[ds.length - 1]} (read from the PDF).`, from_pdf: url }, { date: ds[ds.length - 1], kind: 'exams end', quote: `Date sheet: last exam on ${ds[ds.length - 1]} (read from the PDF).`, from_pdf: url }];
  }
  const out = [];
  lines.forEach((l, k) => { for (const x of dates(l)) { const ctx = (lines[k - 1] || '') + ' ' + l.slice(0, x.i + 4); const kind = kindOf(ctx, x.range); if (kind !== 'date') out.push({ date: x.d, kind, quote: l.slice(0, 300) + ' (from the PDF)', from_pdf: url }); } });
  return out.slice(0, 12);
}

const html = await fetch(SRC, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) }).then(r => r.text());
const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => m[1]);
const notices = [];
for (const r of rows) {
  const cells = [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
  if (cells.length < 4) continue;
  const issuer = txt(cells[1]), body = txt(cells[2]), posted = (txt(cells[3]).match(/(\d{2})-(\d{2})-(\d{4})/) || []);
  const title = body.replace(/\s+New\s.*$/s, '').replace(/\s+Close$/, '').trim();
  const cat = (CATS.find(([, re]) => re.test(title)) || [null])[0];
  if (!cat || !(STUDENT_DIV.test(issuer) || /re-?registration|admission|assignment|term[- ]end|hall ticket|date ?sheet|result/i.test(title))) continue;
  if (/competition|placement|career|recruit|training|conclave|celebrat|faculty|tender|staff/i.test(title)) continue;
  const links = [...cells[2].matchAll(/href="([^"#][^"]*)"/g)].map(m => new URL(ent(m[1]), 'https://www.ignou.ac.in/').href).filter(u => !/javascript:/i.test(u));
  const text = body.replace(/^.*?\sNew\s/s, '').replace(/\sClose$/, '');
  const events = [];
  for (const sentence of text.split(/(?<=[.;])\s+(?=[A-Z(])/)) {
    for (const x of dates(sentence)) {
      const before = sentence.slice(Math.max(0, x.i - 90), x.i + 4);
      events.push({ date: x.d, kind: kindOf(before, x.range), quote: sentence.slice(0, 300) });
    }
  }
  const p = posted.length ? `${posted[3]}-${posted[2]}-${posted[1]}` : null;
  // Key dates usually live in the attached PDF. Read recent ones (last ~120 days) with pdftotext.
  if (!events.length && p && p >= RECENT) for (const u of links.filter(l => /\.pdf$/i.test(l)).slice(0, 2)) events.push(...pdfEvents(u, cat, p));
  notices.push({ id: (p || '') + ' ' + title.slice(0, 120), title, issuer, category: cat, posted: p, links, events });
}
// merge with earlier runs: IGNOU's page only shows recent notices, and we never silently drop history
const prev = fs.existsSync('data/calendar.json') ? JSON.parse(fs.readFileSync('data/calendar.json', 'utf8')).notices : [];
const byId = new Map(prev.map(n => [n.id, n])); for (const n of notices) byId.set(n.id, { ...byId.get(n.id), ...n, last_seen: new Date().toISOString().slice(0, 10) });
const all = [...byId.values()].sort((a, b) => (b.posted || '').localeCompare(a.posted || ''));
fs.writeFileSync('data/calendar.json', JSON.stringify({ source: SRC, checked: new Date().toISOString(), notices: all }, null, 1));
fs.writeFileSync('data/calendar_pdf_cache.json', JSON.stringify(pdfCache));
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`read ${pdfReads} new PDFs`);
const ev = all.flatMap(n => n.events);
console.log(`${rows.length} rows on IGNOU's page; ${notices.length} student notices this run; ${all.length} kept in total; ${ev.length} dated events (${ev.filter(e => e.date >= new Date().toISOString().slice(0, 10)).length} upcoming).`);
const counts = {}; for (const n of notices) counts[n.category] = (counts[n.category] || 0) + 1; console.log(counts);
