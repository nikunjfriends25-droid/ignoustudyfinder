// Builds the static site in site/ from data/catalog.json, data/papers.json, data/materials*.json.
// Every course / programme / school gets a real HTML page (works without JS, on 2G, and is indexable).
// Search is the only JS: site/search.js + lazily-fetched site/search.json.
//   node scripts/build_site.mjs        (env SITE_URL overrides the public base URL)
import './_setup.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { normCode, parseCode } from '../site/norm.js';

const SITE_URL = (process.env.SITE_URL || 'https://nikunjjambu.in/ignoustudyfinder').replace(/\/$/, '');
const REPO = process.env.SITE_REPO || 'nikunjfriends25-droid/ignoustudyfinder';
const LAUNCH = '2026-12-03';
const AUTHOR = 'Nikunj Jambu', LINKEDIN = 'https://www.linkedin.com/in/nikunj-jambu-48271666/';
const SITE_NAME = 'IGNOU Study Finder';

const rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = s => String(s).replace(/[<>:"/\\|?*\s]+/g, '_').replace(/[^\x20-\x7e]/g, '').replace(/[. ]+$/, '').slice(0, 100) || 'x';
const day = iso => iso ? String(iso).slice(0, 10) : '';
const mb = b => b ? (b / 1048576 < 1 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB') : '';
const OUT = 'dist';
// external links (IGNOU's pages and files, other sites) open in a new tab; this site's own pages do not
const extTab = h => h.replace(/<a\b(?![^>]*\btarget=)([^>]*\bhref="(?:https?:)?\/\/[^"]*"[^>]*)>/g, '<a$1 target="_blank" rel="noopener">');
const write = (f, s) => { f = f.replace(/^site\//, OUT + '/'); if (typeof s === 'string' && f.endsWith('.html')) s = extTab(s); fs.mkdirSync(f.replace(/[\\/][^\\/]+$/, ''), { recursive: true }); fs.writeFileSync(f, s); };

fs.rmSync(OUT, { recursive: true, force: true });
for (const f of ['norm.js', 'search.js', 'centres.js', 'calendar.js', 'tour.js', 'archive.js', 'favicon.svg', 'og.png', 'india.geojson']) write('site/' + f, fs.readFileSync('site/' + f));
fs.cpSync('site/fonts', OUT + '/fonts', { recursive: true }); fs.cpSync('site/vendor', OUT + '/vendor', { recursive: true });

const changelog = rd('site/changelog.json'); // newest first; add a row with every meaningful update

// ---------- load ----------
const cat = rd('data/catalog.json');
const papersRaw = fs.existsSync('data/papers.json') ? rd('data/papers.json').papers : [];
// Materials file (gzipped). partial: true = the eGyanKosh crawl is still running; files it has not link-checked yet carry
// ok: null and show a grey "not checked yet" stamp, never a green one.
const mat = fs.existsSync('data/materials.json.gz') ? JSON.parse(zlib.gunzipSync(fs.readFileSync('data/materials.json.gz'))) : { partial: true, items: [] };
for (const i of mat.items) i.path ||= i.paths[0];
const matItems = mat.items, matDone = !mat.partial;
if (!matDone) { // the schools already crawled and checked on their own
  const done = fs.readdirSync('data').filter(f => /^materials_\d+\.json$/.test(f)).flatMap(f => rd('data/' + f).items), ids = new Set(done.map(i => i.handle));
  matItems.splice(0, Infinity, ...done, ...matItems.filter(i => !ids.has(i.handle)));
}
// Wayback Machine copies (collect_archive.mjs): url -> [timestamp, original url]
const copies = fs.existsSync('data/archive.json.gz') ? JSON.parse(zlib.gunzipSync(fs.readFileSync('data/archive.json.gz'))).copies : {};
const arcUrl = u => copies[u] ? `https://web.archive.org/web/${copies[u][0]}id_/${copies[u][1].replace(/ /g, '%20')}` : '';
// Weekly verify_links.mjs results override the crawl-time checks.
const status = fs.existsSync('data/status.json') ? rd('data/status.json') : { links: {} };
const live = (url, ok, at, bytes, why) => { const s = status.links[url]; return s ? { ok: !!s[0], at: s[3] || status.checked, bytes: s[1] ?? bytes, why: s[2] } : { ok: ok === null || ok === undefined ? (ok === null ? null : false) : !!ok, at, bytes, why }; };

// Period labels: IGNOU writes the same thing many ways ("Yearly 1", "Year 1", "Annual 1", "null 1").
const period = p => {
  const s = String(p || '').toLowerCase().replace(/\s+/g, ' ').trim(), n = (s.match(/\d+/) || [''])[0];
  if (/half ?yearly|semester|six ?mon/.test(s)) return { k: 200 + +n, t: `Semester ${n}` }; // incl. IGNOU's "Six monlhly"
  if (/year|annual/.test(s)) return { k: 100 + +n, t: `Year ${n}` };
  return { k: 900 + (+n || 0), t: n ? `Group ${n} (period not stated by IGNOU)` : 'Period not stated by IGNOU' };
};

// ---------- courses ----------
const courses = new Map(); // code -> course
const C = code => { if (!courses.has(code)) courses.set(code, { code, title: '', credits: '', type: '', intro: '', progs: [], papers: [], mats: [], inCatalog: false }); return courses.get(code); };
const schools = cat.schools.filter(s => s.programmes.length); // drops the empty "School of Studies" stub (0 programmes)
const progs = [];
for (const s of schools) for (const p of s.programmes) {
  const pr = { code: p.code, name: p.name, url: p.url, details: p.details || {}, school: s, courses: [] };
  progs.push(pr);
  for (const x of p.courses || []) {
    const c = C(normCode(x.code)); c.inCatalog = true;
    c.title ||= x.title; c.credits ||= x.credits; c.type ||= (x.extra || {})['Course Type (Credit)'] || x.type || '';
    c.intro ||= (x.extra || {})['Course Introduction'] || ''; c.rawCodes = [...new Set([...(c.rawCodes || []), x.code])];
    const per = period(x.period);
    if (!c.progs.some(q => q.p === pr)) c.progs.push({ p: pr, per });
    pr.courses.push({ c, per, credits: String(x.credits || '').trim(), title: (x.title || '').trim() });
    (c.creditSet ||= new Set()).add(String(x.credits || '').trim() || '?');
  }
}

// ---------- papers ----------
for (const p of papersRaw) {
  const r = parseCode(p.file || p.code);
  const targets = r.codes.filter(k => courses.get(k)?.inCatalog);
  for (const k of targets.length ? targets : [r.base]) {
    C(k).papers.push({ session: p.session, key: p.key, variant: r.variant, url: p.url, ...live(p.url, p.verified, p.check?.checked, p.check?.bytes, p.check?.reason), combined: r.codes.length > 1 ? r.codes.join(' + ') : '' });
  }
}

// ---------- materials ----------
// eGyanKosh breadcrumb path -> the crumb that names a course ("MWG-101 Theories of ..."), edition, programme crumb.
const COURSE_CRUMB = /^([A-Z]+(?:-[A-Z]+)*[\s-]*\d{1,4}[A-Z]*)\b/;
const unmatchedMat = [];
for (const it of matItems) {
  const files = it.files.map(f => ({ name: f.name, url: f.url, ...live(f.url, f.ok, f.at, f.size, f.why) }));
  const seen = new Set(); let placed = false, first;
  for (const raw of it.paths || [it.path]) { // an item can be mapped under several programmes/courses
    const path = raw.map(t => t.trim());
    const ci = path.findIndex(t => COURSE_CRUMB.test(t.toUpperCase()) && /\d/.test(t.slice(0, 12)));
    const edition = path.includes('Archived') ? 'Archived' : path.includes('Current') ? 'Current' : '';
    const rec = { title: it.title, handle: it.handle, edition, files, sub: ci >= 0 ? path.slice(ci + 1, -1) : [], path };
    first ||= rec;
    if (ci < 0) continue;
    const code = normCode(path[ci].toUpperCase().match(COURSE_CRUMB)[1]);
    if (!seen.has(code)) { seen.add(code); C(code).mats.push(rec); placed = true; }
  }
  if (!placed) unmatchedMat.push(first);
}
// Programme-level files (Programme Guide, Full Content zip/rar): match "(MAGD)" / "MAGD:" crumbs to catalogue codes.
const progByCode = new Map();
const progMats = new Map();


// ---------- school cover stock: one flat colour per school ----------
const STOCK = ['#E4002B', '#FFC20E', '#00843D', '#0057B8', '#F26522', '#7B2D8E', '#00A3AD', '#C4126F', '#8DC63F', '#1B365D', '#7A4A2A', '#F7A600', '#006F44', '#2E9BD6', '#6D2077', '#E35205', '#00778B', '#55626B', '#F49AC1', '#8C6D1F', '#4B3F99'];
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const onFor = h => contrast(h, '#FFFFFF') >= contrast(h, '#141414') ? '#FFFFFF' : '#141414';
schools.forEach((s, i) => { s.si = i; });
const schoolCss = STOCK.map((h, i) => `.s${i}{--stock:${h};--on:${onFor(h)}}`).join('') + '.sx{--stock:#3d3d3a;--on:#fff}';
fs.writeFileSync(OUT + '/style.css', fs.readFileSync('site/style.css', 'utf8') + '\n' + schoolCss + '\n');
const sc = s => s ? 's' + s.si : 'sx';
const courseSchool = c => c.progs[0]?.p.school;

// ---------- guided tours (steps whose element is missing on a page are skipped) ----------
const TOURS = {
  home: [
    { sel: '#q', title: 'Search anything', text: 'Type a course code in any style (mwg 1, MWG-101), a programme (MAWGS, BCA) or plain words (gender, masters computer). Results appear as you type.' },
    { sel: '.ledger', title: 'Every link is checked', text: 'We open each IGNOU file and keep it only if a real PDF comes back. Green WORKING stamps show the date it last worked; red ones mean IGNOU sent an empty file or an error.' },
    { sel: '.shelf', title: 'Or browse', text: 'Each coloured bar is a school. Open one to see its programmes, then a programme to see all its courses.' },
    { sel: '.nav a[href$="calendar.html"]', title: 'Calendar', text: 'Admission, re-registration and exam dates, read from IGNOU notices. You can filter it to your own programme.', go: 'calendar.html?tour=1', goLabel: 'Open calendar' },
    { sel: '.nav a[href$="centres.html"]', title: 'Regional centres', text: 'Find where you can study a programme, and your regional centre’s address, phone and email.', go: 'centres.html?tour=1', goLabel: 'Open centres' },
  ],
  calendar: [
    { sel: '.calf', title: 'Your programme or course', text: 'Type your programme (like MAWGSR) or a course code. The calendar then shows only your papers, each on its exam day with its session.' },
    { sel: '#perbar', title: 'Year or semester', text: 'After choosing a programme, pick a year or semester to see just those papers.' },
    { sel: '#calclear', title: 'Reset', text: 'Clears your search and returns to the full calendar for this month.' },
    { sel: '.bc-day.td', title: 'Tap a day', text: 'Today is outlined. Yellow days have an IGNOU deadline; blue days have exams. Tap any day for details and links to the notice.' },
    { sel: '.bc-head', title: 'Other months', text: 'Use the arrows, swipe on a phone, or press the left and right keys. Today jumps back to this month.' },
    { sel: '#mine:not(:empty)', title: 'Your exam dates', text: 'The list of your papers with dates, countdown and session appears here, below the calendar.' },
    { sel: '.plate', title: 'Deadlines and notices', text: 'Below the calendar: coming deadlines, exam periods and IGNOU\'s newest notices, each quoting IGNOU and linking to the source.' },
  ],
  centres: [
    { sel: '.filter', title: 'Programme or place', text: 'Type a programme to shortlist the regional and study centres where you can take it (from IGNOU\'s admission portal), or your city or state to find your centre.' },
    { sel: '#map', title: 'Map', text: 'Each square is a regional centre. Matching centres stay yellow; tap one for its address and website.' },
    { sel: '#list', title: 'Centre details', text: 'Address, phone, email and website for every centre. When you search a programme, each card shows its study centres for it.' },
  ],
  course: [
    { sel: '.cover .cells', title: 'The course', text: 'Code, title, credits and the programmes it belongs to. Tap a programme to see its other courses.' },
    { sel: '#qp', title: 'Question papers', text: 'Every previous-year paper IGNOU has published for this code, newest first.' },
    { sel: '.dl', title: 'Download', text: 'Opens IGNOU\'s own PDF in a new tab. The size helps on slow data.' },
    { sel: '.stamp', title: 'Is it working?', text: 'WORKING means we opened the file on that date and it was a real PDF. NOT WORKING means IGNOU\'s link is broken; you can report it.' },
    { sel: '#sm', title: 'Study material', text: 'eGyanKosh blocks and units for this course, each with its own download and stamp.' },
  ],
  programme: [
    { sel: '.slip', title: 'Admission at a glance', text: 'Fee, duration, medium and who can apply, read from IGNOU\'s programme page. IGNOU\'s exact wording is just below.' },
    { sel: '.where', title: 'Where you can study it', text: 'The regional and study centres IGNOU\'s admission portal offers for this programme. Open a centre to see its study centres.' },
    { sel: 'table.rows.prog', title: 'Courses', text: 'All courses by year or semester, with how many papers and study-material files each has. Tap a row to open the course.' },
  ],
};

// ---------- page chrome ----------
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const person = { '@type': 'Person', '@id': SITE_URL + '/#author', name: AUTHOR, url: LINKEDIN, sameAs: [LINKEDIN] };
const ICONS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-dl" viewBox="0 0 16 16"><path d="M8 1.5v9M3.8 6.6 8 10.8l4.2-4.2M2 14.5h12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/></symbol></svg>';
const NAV = [['index.html', 'Search'], ['calendar.html', 'Calendar'], ['schools.html', 'Schools'], ['centres.html', 'Centres'],['coverage.html', 'Coverage'], ['about.html', 'About']];
function page({ path, title, desc, body, root, schema = [], head = '', cover = '', tour = null }) {
  const url = `${SITE_URL}/${path}`.replace(/\/index\.html$/, '/');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#141414"><meta name="author" content="${AUTHOR}"><meta property="article:author" content="${AUTHOR}"><meta property="article:published_time" content="${LAUNCH}T00:00:00+05:30">
<meta property="og:type" content="website"><meta property="og:site_name" content="${SITE_NAME}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${SITE_URL}/og.png">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${SITE_URL}/og.png">
<link rel="preload" href="${root}fonts/anton-subset.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${root}style.css"><link rel="icon" href="${root}favicon.svg">${head}
${ld({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage', '@id': url, url, name: title, description: desc, datePublished: LAUNCH, dateModified: day(new Date().toISOString()), author: { '@id': person['@id'] }, isPartOf: { '@id': SITE_URL + '/#site' } }, ...schema] })}
</head><body>${ICONS}<a class="skip" href="#main">Skip to content</a>
<header class="mast"><div class="wrap"><a class="brand" href="${root}index.html">${SITE_NAME}<span>Unofficial student aid</span></a>
<nav class="nav" aria-label="Main">${NAV.map(([h, t]) => `<a href="${root}${h}"${path === h ? ' aria-current="page"' : ''}>${t}</a>`).join('')}${tour ? '<button type="button" class="tour-btn" id="tour-btn" hidden>Tour</button>' : ''}</nav></div></header>
<main id="main">${cover}${body}</main>${tour ? `<script>window.TOUR=${JSON.stringify(tour).replace(/</g, '\\u003c')}</script><script src="${root}tour.js" defer></script>` : ''}${/class="rep arc"/.test(body) ? `<script src="${root}archive.js" defer></script>` : ''}
<footer class="foot"><div class="wrap"><p><b>Not affiliated with IGNOU.</b> All study material and question papers belong to IGNOU, and every download goes to IGNOU's own servers. Links are checked every week. <a href="${root}about.html">How links are checked</a> · <a href="https://github.com/${REPO}/issues/new?title=Correction%20or%20removal%20request">Corrections and removal requests</a></p>
<p>Built by <a href="${LINKEDIN}" rel="author">${AUTHOR}</a>. No ads, no sign-up, no tracking. <a href="${root}about.html#versions">Version ${changelog[0][0].slice(1)}</a></p></div></footer></body></html>`;
}
const cells = (code, cls = '') => { const ch = [...String(code)]; return `<h1 class="cells${ch.length > 9 ? ' long' : ''}${cls}" aria-label="${esc(code)}">${ch.map(c => `<span class="cell${c === '-' ? ' d' : ''}" aria-hidden="true">${esc(c === ' ' ? '\u00a0' : c)}</span>`).join('')}</h1>`; };
const dshort = iso => { if (!iso) return ''; const d = new Date(iso); return `${d.getUTCDate()} ${'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`; };
const stamp = (f, none) => none ? `<span class="stamp gap">No file on eGyanKosh</span>` : f.ok === null ? `<span class="stamp gap" title="Found on eGyanKosh; the link check has not reached it yet">Not checked yet</span>` : f.ok ? `<span class="stamp ok" title="Checked ${day(f.at)}">Working <i>${dshort(f.at)}</i></span>` : `<span class="stamp bad" title="${esc(f.why || '')}; checked ${day(f.at)}">Not working <i>${dshort(f.at)}</i></span>`;
const report = (what, url) => `<a class="rep" href="https://github.com/${REPO}/issues/new?title=${encodeURIComponent('Broken link: ' + what)}&body=${encodeURIComponent('Link: ' + url + '\nWhat happened: ')}">Report</a>`;
const arc = f => arcUrl(f.url) ? `<a class="rep arc" href="${esc(arcUrl(f.url))}" rel="nofollow" title="Saved by the Wayback Machine in ${copies[f.url][0].slice(0, 4)}. Use it when IGNOU's link does not open.">Wayback copy</a>` : '';
const dl = (f, label) => f.ok || f.ok === null ? `<a class="dl" href="${esc(f.url)}" rel="nofollow"><svg aria-hidden="true"><use href="#i-dl"/></svg>${esc(label)}${f.bytes ? ` <small>${mb(f.bytes)}</small>` : ''}</a>` : `<span class="mute">IGNOU's file is ${esc(/empty/.test(f.why || '') ? 'empty' : /missing|404/.test(f.why || '') ? 'missing' : 'broken')}</span>`;
const sessLabel = s => s.replace('June', 'Jun');
// Project, dissertation, practical and internship courses have no term-end paper by design.
const NO_PAPER = /\b(project|dissertation|internship|field ?work|practicum|practical|lab(oratory)?|viva|workshop|training)\b/i;
const isProject = c => NO_PAPER.test(c.type || '') || NO_PAPER.test(c.title || '');
const projKind = c => { const t = (c.title || '') + ' ' + (c.type || ''); return /dissertation/i.test(t) ? 'dissertation' : /practical|lab/i.test(t) ? 'practical (lab)' : /internship/i.test(t) ? 'internship' : 'project'; };
// Level words so "masters", "phd", "diploma" find programmes whose names say "M.A.", "Doctor of Philosophy" and so on.
const levelTags = name => { const n = name.toLowerCase(); return [
  /^(doctor|ph\.? ?d)/.test(n) && 'phd doctorate doctoral research',
  /^(master|m\.\s?(a|sc|com|ed|lib|phil|tech|s\.w)|mba|mca)/.test(n) && 'master masters postgraduate pg degree',
  /post ?graduate (diploma|certificate)|^pg (diploma|certificate)/.test(n) && 'postgraduate pg diploma',
  /^(bachelor|b\.\s?(a|sc|com|ed|lib|tech|s\.w)|bca|bba)/.test(n) && 'bachelor bachelors degree undergraduate ug graduation',
  /^(advanced )?diploma/.test(n) && 'diploma', /certificate/.test(n) && 'certificate'].filter(Boolean).join(' '); };
const isPhd = p => /^(doctor|ph\.? ?d)/i.test(p.name) || /^PHD/.test(p.code);
const duration = d => { const m = String(d['Duration & Fee Structure'] || '').match(/Minimum\s*Duration\s*:?\s*([^\n]*?)\s*(?:and|,)\s*Maximum\s*Duration\s*:?\s*([^\n.]*)/i); if (!m) return ''; const a = m[1].trim(), b = m[2].trim(); const u = s => (s.match(/month|year/i) || [''])[0].toLowerCase(); return u(a) && u(a) === u(b) ? `${a.replace(/\s*(months?|years?)/i, '')} to ${b}` : `${a} to ${b}`; };

// ---------- course pages ----------
const cPath = code => `c/${slug(code)}.html`;
let built = 0;
for (const c of courses.values()) {
  const school = courseSchool(c);
  c.papers.sort((a, b) => b.key - a.key || a.variant.localeCompare(b.variant));
  const sessions = [...new Set(c.papers.map(p => p.session))];
  const nOk = c.papers.filter(p => p.ok).length;
  const hasVar = c.papers.some(p => p.variant || p.combined);
  const paperRows = c.papers.map(p => `<tr class="${p.ok ? 'ok' : 'bad'}"><td class="sess">${esc(sessLabel(p.session))}</td>${hasVar ? `<td class="what">${p.variant ? esc(p.variant) : ''}${p.combined ? `<small>Combined paper: ${esc(p.combined)}</small>` : ''}</td>` : ''}<td class="act">${dl(p, 'Download PDF')}</td><td class="st">${stamp(p)}${arc(p)}${p.ok ? '' : report(c.code + ' ' + p.session, p.url)}</td></tr>`).join('');
  const groups = new Map();
  for (const m of c.mats) { const k = [m.edition, ...m.sub].filter(Boolean).join(' · ') || 'Course material'; (groups.get(k) || groups.set(k, []).get(k)).push(m); }
  const grp = ([k, ms]) => `<h3 class="sub">${esc(k.replace(/^(Current|Archived) · /, ''))}</h3><table class="rows"><thead><tr><th>Unit</th><th>File</th><th>Status</th></tr></thead><tbody>${ms.sort((a, b) => a.title.localeCompare(b.title, 'en', { numeric: true })).map(m => m.files.length
    ? m.files.map(f => `<tr class="${f.ok ? 'ok' : 'bad'}"><td class="what">${esc(m.title)}${m.files.length > 1 ? `<small>${esc(f.name)}</small>` : ''}</td><td class="act">${dl(f, 'Download')}</td><td class="st">${stamp(f)}${arc(f)}${f.ok ? '' : report(c.code + ' ' + m.title, f.url)}</td></tr>`).join('')
    : `<tr class="bad"><td class="what">${esc(m.title)} <a href="https://egyankosh.ac.in/handle/123456789/${m.handle}">eGyanKosh page</a></td><td class="act"></td><td class="st">${stamp(null, true)}</td></tr>`).join('')}</tbody></table>`;
  const sorted = [...groups].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
  const cur = sorted.filter(([k]) => !k.startsWith('Archived')), arch = sorted.filter(([k]) => k.startsWith('Archived'));
  const nArch = arch.reduce((n, [, ms]) => n + ms.reduce((a, m) => a + m.files.length, 0), 0);
  const matHtml = cur.map(grp).join('') + (arch.length ? `<details class="arch"${cur.length ? '' : ' open'}><summary>Older editions on eGyanKosh (${nArch} files)</summary>${arch.map(grp).join('')}</details>` : '');
  const allF = c.mats.flatMap(m => m.files), nMat = allF.length, nMatOk = allF.filter(f => f.ok).length;
  const title = `${c.code}${c.title ? ' ' + c.title : ''}: question papers & study material | IGNOU`;
  const desc = `${c.code}${c.title ? ' ' + c.title : ''} (IGNOU): ${nOk} working previous-year question papers${sessions.length ? ` (${sessions[sessions.length - 1]} to ${sessions[0]})` : ''} and ${nMatOk} study-material files, each link checked.`;
  const cover = `<section class="cover ${sc(school)}"><div class="wrap">
${cells(c.code)}
${c.title ? `<p class="ctitle">${esc(c.title)}</p>` : ''}
<ul class="facts">${school ? `<li class="on"><a href="../s/${school.id}.html">${esc(school.name)}</a></li>` : '<li>Not in the current IGNOU catalogue</li>'}${(() => { const v = [...(c.creditSet || [])].filter(x => x !== '?'); return v.length > 1 ? `<li>${esc(v.sort((a, b) => a - b).join(' or '))} credits (varies by programme)</li>` : v.length ? `<li>${esc(v[0])} credits</li>` : ''; })()}${c.type ? `<li>${esc(c.type.replace(/\s*\(.*\)$/, ''))}</li>` : ''}${c.progs.map(q => `<li class="on"><a href="../p/${slug(q.p.code)}.html">${esc(q.p.code)}</a> <span>${esc(q.per.t.replace(/^Group \d+ \(period not stated by IGNOU\)$|^Period not stated by IGNOU$/, 'period not stated'))}</span></li>`).join('')}</ul>
${sessions.length || c.mats.length ? `<p class="contents">${[sessions.length && `${sessions.length} sessions of papers`, c.mats.length && `${c.mats.flatMap(m => m.files).length} study-material files`].filter(Boolean).join(' · ')}</p>` : ''}
</div></section>`;
  const body = `<div class="back wrap">
${c.inCatalog ? '' : `<p class="note">This code is not in IGNOU's current programme catalogue. It is probably an older or discontinued course. Papers are listed exactly as IGNOU published them.</p>`}
<section aria-labelledby="qp"><h2 class="plate" id="qp">Question papers <b>${c.papers.length ? `${nOk} of ${c.papers.length} working` : isProject(c) ? `none: ${projKind(c)} course` : 'none found'}</b></h2>
${c.papers.length ? `<table class="rows"><thead><tr><th class="s">Session</th>${hasVar ? '<th>Version</th>' : ''}<th>File</th><th>Status</th></tr></thead><tbody>${paperRows}</tbody></table>` : (isProject(c) ? `<p class="note"><b>No question paper for this course.</b> It is a ${projKind(c)} course, assessed on your submitted work, not a term-end written exam. See the guidelines in your programme guide or study material.</p>` : `<p class="note">IGNOU's question-paper pages (June 2010 onward) have no paper for this code. That is a gap on IGNOU's side, not an error here.</p>`)}</section>
<section aria-labelledby="sm"><h2 class="plate" id="sm">Study material <b>${nMat ? (allF.some(f => f.ok === null) ? `${nMat} files found · ${nMatOk ? nMatOk + ' working, ' : ''}${allF.filter(f => f.ok === null).length} not checked yet` : `${nMatOk} of ${nMat} files working`) : 'none found yet'}</b></h2>
${matHtml || `<p class="note">No study material for this course was found on eGyanKosh${matDone ? '' : ' yet (the eGyanKosh check is still running for most schools)'}.</p>`}</section>
${c.intro ? `<section aria-labelledby="ab"><h2 class="plate" id="ab">About this course</h2><div class="prose"><p>${esc(c.intro)}</p></div></section>` : ''}
<p class="src">Files come from <a href="https://www.ignou.ac.in/studentService/download/questionPapers">IGNOU's question papers</a> and <a href="https://egyankosh.ac.in/">eGyanKosh</a>. A stamp shows the date we last opened the file and found a real PDF.</p></div>`;
  write('site/' + cPath(c.code), page({ path: cPath(c.code), title, desc, body, cover, root: '../', tour: TOURS.course, schema: [{ '@type': 'Course', name: `${c.code} ${c.title}`.trim(), courseCode: c.code, description: (c.intro || desc).slice(0, 300), provider: { '@type': 'CollegeOrUniversity', name: 'Indira Gandhi National Open University', sameAs: 'https://www.ignou.ac.in/' } }] }));
  built++;
}

for (const p of progs) progByCode.set(p.code.toUpperCase(), p);
for (const m of unmatchedMat.splice(0)) {
  const codes = m.path.flatMap(t => [...t.matchAll(/\(([A-Z]{2,}[A-Z0-9]*)\)|^([A-Z]{2,}[A-Z0-9]*)\s*:|\s([A-Z]{3,}[A-Z0-9]*)$/g)].map(x => x[1] || x[2] || x[3]));
  // eGyanKosh often keeps the pre-revision code (MAWGS) where the catalogue has the revised one (MAWGSR); the crumb text shown on the page keeps the original label.
  const p = codes.map(k => progByCode.get(k) || progByCode.get(k + 'R') || progByCode.get(k.replace(/R$/, ''))).find(Boolean);
  if (p) (progMats.get(p) || progMats.set(p, []).get(p)).push(m); else unmatchedMat.push(m);
}

// ---------- admission portal (SAMARTH): which programmes are open, and at which regional / study centres ----------
const adm = fs.existsSync('data/admission.json') ? rd('data/admission.json') : { programmes: [], retrieved_at: '' };
const rcKey = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '').replace('AIZWAL', 'AIZAWL').replace('VISHAKHAPATNAM', 'VISAKHAPATNAM').replace(/^DELHI(\d).*/, 'DELHI$1').replace(/^KOLKATTA$/, 'KOLKATA');
const admBy = new Map(adm.programmes.filter(p => p.code).map(p => [p.code.toUpperCase(), p]));
const admCentres = new Map(); // code -> Map(rcLabel -> [[lscCode, lscName]])
for (const p of adm.programmes) { const m = new Map(); for (const c of p.centres || []) (m.get(c.rc) || m.set(c.rc, []).get(c.rc)).push([c.lsc_code, c.lsc]); admCentres.set((p.code || '').toUpperCase(), m); }

// ---------- regional centres (offering a programme, from each RC's own programme list) ----------
const rcData = fs.existsSync('data/geo/regional_centres.json') ? rd('data/geo/regional_centres.json') : { centres: [], retrieved_at: '' };
const rcByProg = new Map();
for (const r of rcData.centres) for (const code of r.programmes) (rcByProg.get(code) || rcByProg.set(code, []).get(code)).push(r.name);

// ---------- admission slip: IGNOU's eligibility / medium / duration / fee text, read into a ruled form ----------
const inr = n => '₹' + Number(String(n).replace(/,/g, '')).toLocaleString('en-IN');
const span = m => !m ? '' : m % 12 === 0 ? `${m / 12} year${m === 12 ? '' : 's'}` : `${m} months`;
// Eligibility, structured: the main requirement in bold, a slash-separated subject list as chips, and the remaining
// sentences as short conditions. IGNOU's exact wording stays in the "exact wording" block below the slip.
function eligHtml(e) {
  if (!e) return `<p>Not stated on IGNOU's page.</p>`;
  const sents = e.replace(/\s+/g, ' ').split(/(?<=[a-z0-9)\]])\.\s+(?=[A-Z(])/).map(x => x.trim().replace(/\.$/, '')).filter(Boolean);
  const [first, ...rest] = sents;
  let lead = first, chips = [];
  if ((first.match(/\//g) || []).length >= 3) {
    const cut = first.search(/\b(in|of|with)\s+(?=[^/]*\/)/i); // "Graduation in Science/Tech in Food .../Agriculture/..."
    const at = cut >= 0 ? cut + first.slice(cut).indexOf(' ') + 1 : 0;
    lead = first.slice(0, at).trim();
    chips = first.slice(at).split(/\s*\/+\s*/).map(x => x.replace(/\s*\betc\.?$/i, '').trim()).filter(x => x && x.length < 60);
  }
  return `<p class="req"><b>${esc(lead || 'Any of these:')}</b></p>${chips.length ? `<div class="subj">${chips.map(c => `<span>${esc(c)}</span>`).join('')}</div>` : ''}${rest.length ? `<ul class="cond">${rest.map(r => `<li>${esc(r)}.</li>`).join('')}</ul>` : ''}`;
}
function admissionSlip(d) {
  const em = String(d['Eligibility & Medium'] || ''), df = String(d['Duration & Fee Structure'] || '');
  if (!em && !df) return '';
  const elig = (em.match(/Eligibility for admission\s*:?\s*([\s\S]*?)(?=Medium of Instruction|$)/i) || [])[1]?.trim().replace(/\n+/g, ' ') || '';
  const medium = ((em.match(/Medium of Instruction\s*:?\s*([^\n]+)/i) || [])[1] || '').split(/\s*(?:,|&|\band\b|\/)\s*/i).map(s => s.trim()).filter(Boolean);
  const mn = +((df.match(/Minimum\s*Duration\s*:?\s*(\d+)\s*Months?/i) || [])[1] || 0), mx = +((df.match(/Maximum\s*Duration\s*:?\s*(\d+)\s*Months?/i) || [])[1] || 0);
  // fee: IGNOU's structured "INR(Rs.): 5,500.00/- for Per Year"; when that says null, the free-text line that follows
  let fee = '', per = '', feeText = '';
  const f1 = df.match(/INR\s*\(Rs\.?\)\s*:?\s*([\d,]+(?:\.\d+)?)\s*\/?-?\s*(?:for\s+)?(Full Programm?e?|Per Year|Per Semester|Annual)?/i);
  if (f1) { fee = inr(f1[1].replace(/\.\d+$/, '')); per = (f1[2] || '').toLowerCase().replace('full program', 'full programme').replace('full programmee', 'full programme').replace('annual', 'per year'); }
  else {
    const line = df.split('\n').map(s => s.trim()).find(l => /Rs\.?\s*[\d,]{3,}/i.test(l) && !/INR\s*\(Rs/i.test(l)) || '';
    const f2 = line.match(/Rs\.?\s*([\d,]{3,})\s*\/?-?\s*(?:\(([^)]*)\)|(per (?:year|semester)|for (?:the )?full programme))?/i);
    if (f2) { fee = inr(f2[1]); per = (f2[2] || f2[3] || '').toLowerCase(); feeText = line; }
  }
  const intl = /not offered for International/i.test(df) ? 'Not offered to international students' : ((df.match(/(?:USD|US\s*\$)\s*:?\s*\$?\s*([\d,]+(?:\.\d+)?)/i) || [])[1] ? `US$ ${df.match(/(?:USD|US\s*\$)\s*:?\s*\$?\s*([\d,]+(?:\.\d+)?)/i)[1].replace(/\.00$/, '')} for international students` : '');
  const examNote = /Exam Fees? is not included/i.test(df) ? 'Exam fee is extra, as decided by IGNOU.' : '';
  const scale = 96, pct = m => Math.min(100, Math.round(100 * m / scale));
  return `<h2 class="plate">Admission at a glance <b>from IGNOU's programme page</b></h2>
<div class="slip">
<div class="slot fee"><span class="lab">Fee</span>${fee ? `<span class="big">${esc(fee)}</span><span class="per">${esc(per || 'see IGNOU\'s note')}</span>` : '<span class="per">Not stated on IGNOU\'s page</span>'}${feeText ? `<small>IGNOU says: "${esc(feeText.slice(0, 160))}"</small>` : ''}${intl ? `<small>${esc(intl)}</small>` : ''}${examNote ? `<small>${esc(examNote)}</small>` : ''}</div>
<div class="slot dur"><span class="lab">Duration</span>${mn && mx ? `<span class="big">${esc(span(mn))}</span><span class="per">to finish at the earliest; up to ${esc(span(mx))} allowed</span><span class="track" aria-hidden="true"><i class="mn" style="width:${pct(mn)}%"></i><i class="mx" style="width:${pct(mx) - pct(mn)}%"></i></span><span class="ticks" aria-hidden="true"><b>0</b><b>2 yrs</b><b>4 yrs</b><b>6 yrs</b><b>8 yrs</b></span>` : '<span class="per">Not stated on IGNOU\'s page</span>'}</div>
<div class="slot med${elig.length > 140 ? ' wide' : ''}"><span class="lab">Medium</span>${medium.length ? `<span class="langs">${medium.map(m => `<b>${esc(m)}</b>`).join('')}</span>` : '<span class="per">Not stated</span>'}</div>
<div class="slot elig${elig.length > 140 ? ' wide' : ''}"><span class="lab">Who can apply</span>${eligHtml(elig)}</div>
</div>
<details class="raw"><summary>IGNOU's exact wording</summary><p class="pre">${esc([em, df].filter(Boolean).join('\n\n'))}</p></details>`;
}

// ---------- programme pages ----------
const pPath = code => `p/${slug(code)}.html`;
for (const p of progs) {
  // IGNOU's lists mix in oddities: a "semester 1" row with no credits inside a yearly programme (an older code),
  // and an unlabelled "Group" list repeating courses already placed. Keep them visible, but apart.
  const sorted = p.courses.sort((a, b) => a.per.k - b.per.k || a.c.code.localeCompare(b.c.code));
  const kind = per => per.k >= 900 ? 'g' : per.k >= 200 ? 's' : 'y';
  const counts = { y: 0, s: 0 }; for (const x of sorted) if (kind(x.per) !== 'g') counts[kind(x.per)]++;
  const main = counts.y >= counts.s ? 'y' : 's';
  const placed = new Set(sorted.filter(x => kind(x.per) === main || (kind(x.per) !== 'g' && x.credits)).map(x => x.c));
  const byPer = new Map(), odd = [];
  for (const x of sorted) {
    const k = kind(x.per);
    if (k === 'g') { if (!placed.has(x.c)) odd.push(x.c); continue; } // group list: only courses not already placed
    if (k !== main && !x.credits) { odd.push(x.c); continue; } // e.g. MWG-002 "semester 1", no credits, in a yearly MA
    (byPer.get(x.per.t) || byPer.set(x.per.t, []).get(x.per.t)).push(x.c);
  }
  if (odd.length) byPer.set('Also listed on IGNOU\'s page', [...new Set(odd)]);
  // Electives: when IGNOU lists more credits of courses than the degree needs, not every course is compulsory.
  const need = +((Object.values(p.details || {}).join(' ').match(/\b(\d{2,3})\s*-?\s*credits?\b/i) || [])[1] || 0);
  const entryOf = new Map(); for (const x of sorted) if (!entryOf.has(x.c)) entryOf.set(x.c, x);
  const listedCr = [...new Set([...byPer].filter(([t]) => !t.startsWith('Also')).flatMap(([, cs]) => cs))].reduce((a, c) => a + (+entryOf.get(c).credits || 0), 0);
  const guide = (progMats.get(p) || []).find(m => /guide/i.test(m.path.join(' ')) && m.files.some(f => f.ok));
  const electiveNote = need && listedCr > need ? `<p class="note"><b>Not every course here is compulsory.</b> IGNOU lists ${listedCr} credits of courses for this ${need}-credit programme, so some are electives you choose between${byPer.size > 1 ? ' (usually in the later year or semesters)' : ''}. IGNOU's course list does not mark which ones. ${guide ? `<a href="${esc(guide.files.find(f => f.ok).url)}" rel="nofollow">The Programme Guide</a> explains the choices.` : 'Check the Programme Guide or ask your regional centre.'}</p>` : '';
  const n = c => ({ p: c.papers.filter(q => q.ok).length, m: c.mats.flatMap(m => m.files).filter(f => f.ok !== false).length }); // found files, minus ones checked and broken
  const tbl = electiveNote + [...byPer].map(([t, cs]) => t.startsWith('Also') ? tblFor(t, cs).replace('</h3>', '</h3><p class="mute">IGNOU’s programme page also lists these outside its year or semester plan. They are often an older code, or have no credits stated.</p>') : tblFor(t, cs)).join('');
  function tblFor(t, cs) { return [[t, cs]].map(([t, cs]) => `<h3 class="sub">${esc(isPhd(p) && !t.startsWith('Also') ? t + ' coursework' : t)}</h3><table class="rows prog"><thead><tr><th>Course</th><th>Title</th><th class="num">Credits</th><th class="num">Papers</th><th class="num">Material</th></tr></thead><tbody>${[...new Set(cs)].map(c => { const k = n(c); const h = `../${cPath(c.code)}`; return `<tr class="go"><td class="code"><a href="${h}">${esc(c.code)}</a></td><td class="what"><a href="${h}" tabindex="-1">${esc(entryOf.get(c).title || c.title)}</a></td><td class="num">${esc(entryOf.get(c).credits) || '<span class="mute">not stated</span>'}</td><td class="num">${k.p ? `${k.p} <span class="mute">${k.p === 1 ? "paper" : "papers"}</span>` : isProject(c) ? `<span class="mute">${projKind(c).replace(' (lab)', '')}</span>` : '<span class="z">0 papers</span>'}</td><td class="num">${k.m ? `${k.m} <span class="mute">${k.m === 1 ? "file" : "files"}</span>` : '<span class="mute">0 files</span>'}</td></tr>`; }).join('')}</tbody></table>`).join(''); }
  const d = p.details, rcs = rcByProg.get(p.code.toUpperCase()) || [];
  const open = admBy.get(p.code.toUpperCase());
  const plain = n => n.replace(/\s*\([A-Z0-9_]+\)\s*$/, '').toLowerCase().replace(/[^a-z]/g, '');
  const successor = !open && progs.find(q => q !== p && admBy.has(q.code.toUpperCase()) && plain(q.name) === plain(p.name));
  const where = open ? (() => { const m = admCentres.get(p.code.toUpperCase()) || new Map(); const nLsc = [...m.values()].reduce((a, v) => a + v.length, 0);
    return `<h2 class="plate">Where you can study it <b>${m.size} regional ${m.size === 1 ? 'centre' : 'centres'} · ${nLsc} study ${nLsc === 1 ? 'centre' : 'centres'}</b></h2>
<p class="mute">From IGNOU's admission portal, the centres an applicant can choose for this programme (retrieved ${esc(adm.retrieved_at)}). <a href="../centres.html?q=${encodeURIComponent(p.code)}">See them on the map</a> · <a href="${esc(open.source_url)}">IGNOU's admission page</a></p>
<div class="where">${[...m].sort((a, b) => a[0].localeCompare(b[0])).map(([rc, ls]) => `<details><summary><b>${esc(rc)}</b> <span class="mute">${ls.length} study ${ls.length === 1 ? 'centre' : 'centres'}</span></summary><ul>${ls.map(([c, n]) => `<li><span class="lsc">${esc(c)}</span> ${esc(n)}</li>`).join('')}</ul></details>`).join('')}</div>`; })() : '';
  const cover = `<section class="cover ${sc(p.school)}"><div class="wrap">${cells(p.code)}<p class="ctitle">${esc(p.name.replace(/\s*\([A-Z0-9_]+\)\s*$/, ''))}</p>
<ul class="facts"><li class="on"><a href="../s/${p.school.id}.html">${esc(p.school.name)}</a></li>${duration(d) ? `<li>${esc(duration(d))}</li>` : ''}<li>${new Set(p.courses.map(x => x.c)).size} courses</li>${open ? '<li class="on">Open for admission</li>' : `<li>Not open for admission now${successor ? '' : ''}</li>`}</ul>${!open ? `<p class="contents">${successor ? `IGNOU's admission portal does not list ${esc(p.code)}. The programme open for admission now is <a href="${slug(successor.code)}.html">${esc(successor.code)}</a>.` : `IGNOU's admission portal does not list ${esc(p.code)}, so it is probably an older version or not taking new students. Existing students' papers and material are below.`}</p>` : ''}</div></section>`;
  const body = `<div class="back wrap">${admissionSlip(d)}${where}<h2 class="plate">Courses <b>tap a code for its papers and material</b></h2>
${tbl || '<p class="note">IGNOU\'s programme page lists no courses for this programme.</p>'}
${progMats.has(p) ? `<h2 class="plate">Programme guide and full downloads</h2><table class="rows"><tbody>${progMats.get(p).flatMap(m => m.files.length ? m.files.map(f => `<tr class="${f.ok ? 'ok' : 'bad'}"><td class="what">${esc(m.path.slice(-2).join(' · '))}<small>${esc(f.name)}</small></td><td class="act">${dl(f, 'Download')}</td><td class="st">${stamp(f)}${arc(f)}</td></tr>`) : [`<tr class="bad"><td class="what">${esc(m.title)}</td><td class="act"></td><td class="st">${stamp(null, true)}</td></tr>`]).join('')}</tbody></table>` : ''}
${d.Introduction ? `<h2 class="plate">About the programme</h2><div class="prose"><p class="pre">${esc(d.Introduction)}</p></div>` : ''}
<p class="src">Source: <a href="${esc(p.url)}">IGNOU programme page</a></p></div>`;
  write('site/' + pPath(p.code), page({ path: pPath(p.code), tour: TOURS.programme, title: `${p.name}: courses, question papers & study material | IGNOU`, desc: `All ${new Set(p.courses.map(x => x.c)).size} courses of IGNOU ${p.name} with checked links to previous-year question papers and eGyanKosh study material.`, body, cover, root: '../' }));
}

// ---------- school pages, schools list ----------
const spine = (s, root) => `<li><a class="${sc(s)}" href="${root}s/${s.id}.html"><span>${esc(s.name.replace(/^School of /, ''))}</span><small>${s.programmes.length} programmes</small></a></li>`;
for (const s of schools) {
  const cover = `<section class="cover ${sc(s)}"><div class="wrap"><h1 class="pname">${esc(s.name)}</h1><ul class="facts"><li class="on"><a href="../schools.html">All schools</a></li><li>${s.programmes.length} programmes</li></ul></div></section>`;
  const body = `<div class="back wrap"><h2 class="plate">Programmes</h2><table class="rows prog"><tbody>${s.programmes.map(p => { const h = `../${pPath(p.code)}`; return `<tr class="go"><td class="code"><a href="${h}">${esc(p.code)}</a></td><td class="what"><a href="${h}" tabindex="-1">${esc(p.name.replace(/\s*\([A-Z0-9_]+\)\s*$/, ''))}</a></td><td class="num"><a href="${h}" tabindex="-1">${new Set((p.courses || []).map(x => normCode(x.code))).size} <span class="mute">courses</span></a></td></tr>`; }).join('')}</tbody></table></div>`;
  write(`site/s/${s.id}.html`, page({ path: `s/${s.id}.html`, title: `${s.name} programmes | IGNOU Study Finder`, desc: `IGNOU ${s.name}: ${s.programmes.length} programmes with course lists, question papers and study material.`, body, cover, root: '../' }));
}
write('site/schools.html', page({ path: 'schools.html', title: 'All IGNOU schools and programmes | IGNOU Study Finder', desc: `All ${schools.length} IGNOU schools and ${progs.length} programmes.`, root: '', body: `<div class="sheet wrap"><h1 class="ask">All ${schools.length} schools</h1><ul class="spines">${schools.map(s => spine(s, '')).join('')}</ul></div>` }));

// ---------- regional centres map page ----------
// State and zone from IGNOU's official zone table (pages/181); else the state named in the address.
const rcStates = fs.existsSync('data/geo/rc_states.json') ? rd('data/geo/rc_states.json').rc : {};
const sqn = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '');
const STATES = ['Andaman and Nicobar', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
for (const r of rcData.centres) {
  const hit = Object.entries(rcStates).find(([k]) => sqn(k) === sqn(r.name) || sqn(k).replace('AIZWAL', 'AIZAWL') === sqn(r.name) || (sqn(k) === 'BANGALORE' && r.name === 'Bangalore'));
  const addr = r.address.join(' ');
  r.state = hit ? hit[1].state.replace('Orissa', 'Odisha') : (STATES.find(s => new RegExp(s.replace(/ and /, '.{1,5}'), 'i').test(addr)) || '');
}
const rcList = rcData.centres.map(r => `<li data-k="${esc(rcKey(r.name))}"><h3>${esc(r.name)}</h3>${r.state ? `<p class="mute">${esc(r.state)}</p>` : ''}
<p>${r.address.map(esc).join('<br>')}</p>${r.note ? `<p class="mute">${esc(r.note)}</p>` : ''}
<p>${r.phones.map(esc).join('<br>')}</p><p>${r.email.map(e => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join(', ')}</p>
<p><a href="${esc(r.site)}">RC website</a>${r.lsc_list ? ` · <a href="${esc(r.lsc_list)}">Study centre list</a>` : ''}${r.jurisdiction ? ` · <a href="${esc(r.jurisdiction.url)}">Districts covered</a>` : ''}</p>
<p class="acc"><a href="${esc(r.site)}/programmes/list">Programmes on its website</a> (often incomplete) · map point: ${esc(r.geo ? r.geo.accuracy : 'not placed')}</p></li>`).join('');
const knownKeys = new Set(rcData.centres.map(r => rcKey(r.name)));
const extraRcs = [...new Set(adm.programmes.flatMap(p => (p.centres || []).map(c => c.rc)))].filter(n => !knownKeys.has(rcKey(n))).sort();
const extraList = extraRcs.map(n => `<li data-k="${esc(rcKey(n))}" data-extra hidden><h3>${esc(n)}</h3><p class="mute">Listed on IGNOU's admission portal. IGNOU's regional-centre list gives no address or website for it (Army, Navy and Assam Rifles centres serve their own personnel).</p></li>`).join('');
const admCentresJson = Object.fromEntries([...admCentres].map(([code, m]) => [code, Object.fromEntries([...m].map(([rc, ls]) => [rcKey(rc), ls]))]));
// one small file per programme (loaded only when picked) + a tiny index of programme names
for (const [code, m] of Object.entries(admCentresJson)) if (code) write(`site/adm/${slug(code)}.json`, JSON.stringify(m));
write('site/adm/index.json', JSON.stringify({ retrieved_at: adm.retrieved_at, p: adm.programmes.filter(p => p.code).map(p => [p.code, p.name]) }));
// overseas study centres (collect_osc.mjs, from IGNOU's list on pages/180)
const osc = fs.existsSync('data/geo/overseas_centres.json') ? rd('data/geo/overseas_centres.json') : { centres: [] };
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const oscLi = c => `<li data-k="${esc(c.id)}" data-os><h3>${esc(c.place)}</h3><p class="acc">Overseas study centre ${esc(c.id)}${c.placed_at ? ` · ${esc(c.placed_at)}` : ''}</p>
<p>${esc(c.lines[0] || '')}</p><p>${c.lines.slice(1).map(l => esc(l).replace(EMAIL, m => `<a href="mailto:${m}">${m}</a>`)).join('<br>')}</p>${c.existing_only ? `<p class="mute">For existing students only. Programmes: ${esc(c.programmes)}</p>` : ''}</li>`;
const oscFresh = osc.centres.filter(c => !c.existing_only), oscOld = osc.centres.filter(c => c.existing_only);
const oscHtml = osc.centres.length ? `<h2 class="plate" id="overseas">Overseas study centres <b>${osc.centres.length} centres outside India</b></h2>
<p class="prose">From IGNOU's <a href="${esc(osc.source)}">list of overseas study centres</a>${osc.updated_on ? ` (updated ${esc(osc.updated_on)})` : ''}. ${oscFresh.length} take new admissions${osc.programmes_pdf ? `; see the <a href="${esc(osc.programmes_pdf)}">programmes they offer</a>` : ''}${osc.fee_pdf ? ` and the <a href="${esc(osc.fee_pdf)}">fees</a>` : ''}. ${oscOld.length} former partner institutions serve existing students only. Zoom the map out to see them (hollow pins).</p>
<ul class="rcs" id="olist">${oscFresh.map(oscLi).join('')}</ul>${oscOld.length ? `<h3 class="sub">For existing students only</h3><ul class="rcs">${oscOld.map(oscLi).join('')}</ul>` : ''}` : '';
const oscGeo = osc.centres.filter(c => c.lat != null).map(c => [c.id, c.place, c.lat, c.lon, c.lines[0] || '', (c.lines.join(' ').match(EMAIL) || [''])[0]]);
const rcGeo = rcData.centres.filter(r => r.geo).map(r => [r.name, +r.geo.lat.toFixed(4), +r.geo.lon.toFixed(4), r.state, r.address.join(', '), (r.email[0] || ''), r.site]);
write('site/centres.html', page({ path: 'centres.html', root: '', tour: TOURS.centres, title: 'IGNOU regional centres map: address, phone, email | IGNOU Study Finder', desc: `Map and list of all ${rcData.centres.length} IGNOU regional centres and ${osc.centres.length} overseas study centres with address, phone, email, website and the programmes each one offers.`,
  head: '<link rel="stylesheet" href="vendor/leaflet/leaflet.css">',
  body: `<div class="sheet wrap"><h1 class="ask">Regional centres</h1>
<p class="prose">Your regional centre handles admission, exams, assignments and study centres. Type a <b>programme</b> (code or name) to shortlist the regional and study centres where you can take it, from IGNOU's admission portal. Or type your <b>city or state</b> to find your centre.</p>
<div class="filter"><label for="prog">Search</label><div class="combo"><input id="prog" class="find" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sugg" autocomplete="off" spellcheck="false" placeholder="Programme or place: MAWGSR, gender, BCA, Patna, Kerala…"><ul id="sugg" class="sugg" role="listbox" hidden></ul></div></div>
<p id="count" class="mute" aria-live="polite"></p>
<div id="map" role="region" aria-label="Map of regional centres"><noscript><p class="note" style="margin:1rem">The map needs JavaScript. All centres are listed below.</p></noscript></div>
<p class="src">Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors. Points are placed at the PIN-code or locality centre (geocoded with OSM Nominatim and hand-checked), not the exact building. Details come from each centre's own website, retrieved ${esc(rcData.retrieved_at)}. India's outline and state lines: Survey of India, via <a href="https://github.com/yashveeeeeeer/india-geodata">india-geodata</a> (CC BY 4.0). Overseas centres are placed at their town or locality.</p>
<h2 class="plate">All centres <b>address, phone, email, website</b></h2><ul class="rcs" id="list">${rcList}${extraList}</ul>${oscHtml}</div>
<script>window.RC=${JSON.stringify(rcGeo).replace(/</g, '\\u003c')};window.OSC=${JSON.stringify(oscGeo).replace(/</g, '\\u003c')}</script><script src="vendor/leaflet/leaflet.js" defer></script><script src="centres.js" defer></script>` }));

// ---------- calendar (from IGNOU's announcements; collect_calendar.mjs runs daily) ----------
{
  const cal = fs.existsSync('data/calendar.json') ? rd('data/calendar.json') : { notices: [], checked: '' };
  const today = new Date().toISOString().slice(0, 10);
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  const nice = d => { const [y, m, dd] = d.split('-').map(Number); return `${dd} ${MONTHS[m - 1].slice(0, 3)} ${y}`; };
  const KIND = { 'last date': 'Last date', extended: 'Extended to', opens: 'Opens', exam: 'Exam', 'exams start': 'Exams start', 'exams end': 'Exams end', date: 'Date' };
  const noticeUrl = n => n.links.find(l => /\.pdf$/i.test(l)) || cal.source;
  // one row per (notice, date, kind); exam start/end pairs become a period
  const ev = [];
  for (const n of cal.notices) {
    const seen = new Set();
    for (const e of n.events) { const k = e.date + e.kind; if (seen.has(k)) continue; seen.add(k); ev.push({ ...e, n }); }
  }
  const periods = cal.notices.map(n => ({ n, s: n.events.find(e => e.kind === 'exams start'), e: n.events.find(e => e.kind === 'exams end') })).filter(p => p.s && p.e);
  // per-course exam dates (from the date sheets' table cells) + programme -> courses, both lazy-loaded by calendar.js
  const shortLab = t => /practical/i.test(t) ? 'Practical exams' : /e-?vidya/i.test(t) ? 'e-Vidya Bharti exams' : /goal/i.test(t) ? 'GOAL exams (Guyana)' : 'Term-end exams';
  const sched = {};
  for (const p of periods) if (p.s.schedule && p.e.date >= today) for (const [code, ds] of Object.entries(p.s.schedule)) (sched[code] ||= []).push(...ds.map(([d, ses]) => [d, ses, shortLab(p.n.title), noticeUrl(p.n)]));
  write('site/cal/sched.json', JSON.stringify(sched));
  const progCourses = Object.fromEntries(progs.map(p => [p.code, [p.name.replace(/\s*\([A-Z0-9_]+\)\s*$/, ''), [...new Map(p.courses.map(x => [x.c.code, [x.c.code, x.title || x.c.title, /^(Year|Semester) \d+$/.test(x.per.t) ? x.per.t : '']])).values()]]]));
  write('site/cal/prog.json', JSON.stringify(progCourses));
  const courseTitles = Object.fromEntries([...courses.values()].filter(c => sched[c.code]).map(c => [c.code, c.title]));
  write('site/cal/courses.json', JSON.stringify(courseTitles));
  const upcoming = ev.filter(e => e.date >= today && e.kind !== 'exams start' && e.kind !== 'exams end').sort((a, b) => a.date.localeCompare(b.date));
  const livePeriods = periods.filter(p => p.e.date >= today).sort((a, b) => a.s.date.localeCompare(b.s.date));
  const row = e => `<tr><td class="sess">${nice(e.date)}<small class="left" data-d="${e.date}"></small></td><td class="what"><b>${esc(KIND[e.kind] || e.kind)}: ${esc(e.n.category)}</b> <a href="${esc(noticeUrl(e.n))}" rel="nofollow">${esc(e.n.title.replace(/^(Notification|Announcement|MediaRelease):\s*/, ''))}</a><small>IGNOU says: "${esc(e.quote.replace(/\s*\(from the PDF\)$/, '').replace(/\.+$/, ''))}."</small></td></tr>`;
  const prow = p => `<tr><td class="sess">${nice(p.s.date)}<br>to ${nice(p.e.date)}</td><td class="what"><b>${esc(p.n.category === 'Date sheet' ? 'Exam period' : p.n.category)}</b> <a href="${esc(noticeUrl(p.n))}" rel="nofollow">${esc(p.n.title.replace(/^(Notification|Announcement):\s*/, ''))}</a><small>Read from the date sheet PDF: first and last exam date. Check your own course's date in the PDF.</small></td></tr>`;
  // month grids: this month and the next three
  const evDays = new Map(); for (const e of ev) (evDays.get(e.date) || evDays.set(e.date, []).get(e.date)).push(e);
  const inPeriod = d => periods.some(p => d >= p.s.date && d <= p.e.date);
  const grid = (y, m) => {
    const first = new Date(Date.UTC(y, m, 1)), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), lead = (first.getUTCDay() + 6) % 7;
    const cells = [...Array(lead).fill('<td></td>'), ...Array.from({ length: days }, (_, i) => {
      const d = `${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, has = evDays.get(d)?.filter(e => !/exams/.test(e.kind));
      return `<td class="${[has?.length && 'ev', inPeriod(d) && 'ex', d === today && 'td'].filter(Boolean).join(' ')}"${has?.length ? ` title="${esc(has.map(e => (KIND[e.kind] || e.kind) + ': ' + e.n.category).join('; '))}"` : ''}>${i + 1}</td>`;
    })];
    const wk = []; for (let i = 0; i < cells.length; i += 7) wk.push(`<tr>${cells.slice(i, i + 7).join('')}${'<td></td>'.repeat(Math.max(0, 7 - cells.slice(i, i + 7).length))}</tr>`);
    return `<figure class="month"><figcaption>${MONTHS[m]} ${y}</figcaption><table><thead><tr>${'Mon Tue Wed Thu Fri Sat Sun'.split(' ').map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${wk.join('')}</tbody></table></figure>`;
  };
  const t0 = new Date(); const months = Array.from({ length: 4 }, (_, i) => { const d = new Date(Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth() + i, 1)); return grid(d.getUTCFullYear(), d.getUTCMonth()); }).join('');
  const recent = cal.notices.filter(n => n.posted && n.posted >= new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10));
  const body = `<div class="sheet wrap"><h1 class="ask">Calendar</h1>
<div class="filter calf"><label for="calq">Show exams for</label><div class="combo"><input id="calq" class="find" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="calsugg" autocomplete="off" spellcheck="false" placeholder="Your programme or course: MAWGSR, MWG-101, BCA…"><ul id="calsugg" class="sugg" role="listbox" hidden></ul></div><button type="button" class="reset" id="calclear" disabled aria-label="Reset the calendar search">Reset</button></div>
<div id="perbar" class="perbar" role="group" aria-label="Year or semester"></div>
<section class="bigcal" aria-label="Month calendar">
<div class="bc-head"><button type="button" class="bc-nav" id="bc-prev" aria-label="Previous month">‹</button><h2 id="bc-title" aria-live="polite"></h2><button type="button" class="bc-nav" id="bc-next" aria-label="Next month">›</button><button type="button" class="bc-today" id="bc-today">Today</button></div>
<div class="bc-grid" id="bc-grid" role="grid"></div>
<p class="bc-key"><span class="k-ev"></span> IGNOU date <span class="k-ex"></span> exam days <span class="k-td"></span> today · tap a date for details · swipe or use ‹ › for other months</p>
<noscript><p class="note">The calendar needs JavaScript. All dates are listed below.</p></noscript>
</section>
<div id="mine" aria-live="polite"></div>
<p class="prose">Admission, re-registration, assignment, exam-form, hall-ticket, date-sheet and result dates, read from <a href="${esc(cal.source)}">IGNOU's own announcements</a> and their PDFs. Checked every day; last check <b>${esc(day(cal.checked))}</b>. Dates are read automatically, so each one quotes IGNOU's sentence: always confirm in the notice before you act.</p>

<dialog id="bc-pop" class="bc-pop" aria-labelledby="bc-pop-h"><form method="dialog"><button class="bc-x" aria-label="Close">×</button></form><h3 id="bc-pop-h"></h3><div id="bc-pop-body"></div></dialog>
<script>window.CAL=${JSON.stringify({ today, events: ev.filter(e => !/exams/.test(e.kind)).map(e => ({ d: e.date, k: KIND[e.kind] || e.kind, c: e.n.category, t: e.n.title.replace(/^(Notification|Announcement|MediaRelease):\s*/, ''), u: noticeUrl(e.n), q: e.quote.replace(/\s*\(from the PDF\)$/, '').replace(/\.+$/, '') })), periods: periods.map(p => ({ s: p.s.date, e: p.e.date, days: p.s.days || null, l: /practical/i.test(p.n.title) ? 'Practical exams' : /e-?vidya/i.test(p.n.title) ? 'e-Vidya Bharti exams' : /goal/i.test(p.n.title) ? 'GOAL exams (Guyana)' : 'Term-end exams', t: p.n.title.replace(/^(Notification|Announcement):\s*/, ''), u: noticeUrl(p.n) })) }).replace(/</g, '\\u003c')}</script>
<script src="calendar.js" defer></script>
<h2 class="plate">Coming up <b>${upcoming.length} ${upcoming.length === 1 ? "date" : "dates"}</b></h2>
${upcoming.length ? `<table class="rows cal">${upcoming.map(row).join("")}</table>` : '<p class="note">No upcoming dates found in IGNOU\'s current notices.</p>'}
${livePeriods.length ? `<h2 class="plate">Exam periods</h2><table class="rows cal">${livePeriods.map(prow).join('')}</table>` : ''}
<h2 class="plate">New notices <b>last 60 days</b></h2><table class="rows cal">${recent.map(n => `<tr><td class="sess">${nice(n.posted)}</td><td class="what"><b>${esc(n.category)}</b> <a href="${esc(noticeUrl(n))}" rel="nofollow">${esc(n.title.replace(/^(Notification|Announcement|MediaRelease):\s*/, ''))}</a><small>${esc(n.issuer)}</small></td></tr>`).join('')}</table>
<p class="src">Source: <a href="${esc(cal.source)}">IGNOU announcements</a>. IGNOU sometimes revises dates; the newest notice wins.</p></div>
<script>for(const s of document.querySelectorAll('.left[data-d]')){const d=Math.round((new Date(s.dataset.d+'T00:00:00')-new Date(new Date().toDateString()))/864e5);s.textContent=d===0?'today':d===1?'tomorrow':d>1?'in '+d+' days':'';}</script>`;
  write('site/calendar.html', page({ path: 'calendar.html', root: '', tour: TOURS.calendar, title: 'IGNOU calendar: admission, re-registration, assignment and exam dates | IGNOU Study Finder', desc: 'Upcoming IGNOU dates: re-registration and admission last dates, assignment submission, exam forms, hall tickets and term-end exam periods, read from IGNOU\'s announcements and checked daily.', body }));
}

// ---------- coverage ----------
const cat_ = [...courses.values()].filter(c => c.inCatalog);
const examCourses = cat_.filter(c => !isProject(c) || c.papers.length);
const withP = cat_.filter(c => c.papers.some(p => p.ok)).length, withM = cat_.filter(c => c.mats.some(m => m.files.some(f => f.ok))).length;
const allP = [...courses.values()].flatMap(c => c.papers), allF = [...courses.values()].flatMap(c => c.mats.flatMap(m => m.files));
const sess = {}; for (const p of papersRaw) { const s = (sess[p.session] ||= { key: p.key, n: 0, ok: 0 }); s.n++; if (live(p.url, p.verified).ok) s.ok++; }
const lastCheck = allP.map(x => x.at).filter(Boolean).sort().pop();
const nf = n => n.toLocaleString('en-IN');
const stats = { built: new Date().toISOString(), lastCheck: day(lastCheck), lastCheckShort: dshort(lastCheck), catalogCourses: nf(cat_.length), withPaper: nf(withP), withMaterial: nf(withM), papers: nf(papersRaw.length), papersOk: nf(papersRaw.filter(p => live(p.url, p.verified).ok).length), /* unique links: a combined paper counts once */ matFiles: nf(allF.length), matOk: nf(allF.filter(f => f.ok).length), programmes: nf(progs.length), schools: schools.length, centres: rcData.centres.length };
write('site/coverage.html', page({ path: 'coverage.html', title: 'Coverage and link health | IGNOU Study Finder', desc: 'How many IGNOU courses have a working question paper and study material, and how many of IGNOU\'s links are broken.', root: '', body: `<div class="sheet wrap"><h1 class="ask">What works, what's missing</h1>
<div class="ledger"><span class="big">Checked ${esc(stats.lastCheckShort)}</span><p>Question papers were last checked on that date; study material is checked as it is found, and each file shows its own date. A file counts as working only if it really starts as a PDF (or ZIP/RAR). Checks repeat every week.</p></div>
<table class="rows stat"><tbody>
<tr><td class="what">Courses in IGNOU's catalogue</td><td class="num">${stats.catalogCourses}</td></tr>
<tr><td class="what">…with at least one working question paper <small>${nf(cat_.length - examCourses.length)} project, dissertation or practical courses have no paper by design and are left out of this share</small></td><td class="num">${stats.withPaper} <span class="mute">(${Math.round(100 * withP / examCourses.length)}% of ${nf(examCourses.length)})</span></td></tr>
<tr><td class="what">…with working study material${matDone ? '' : ' <small>eGyanKosh check still running for most schools</small>'}</td><td class="num">${stats.withMaterial} <span class="mute">(${Math.round(100 * withM / cat_.length)}%)</span></td></tr>
<tr><td class="what">Question-paper links working</td><td class="num">${stats.papersOk} <span class="mute">of ${stats.papers}</span></td></tr>
<tr><td class="what">Study-material files working</td><td class="num">${stats.matOk} <span class="mute">of ${stats.matFiles}</span></td></tr></tbody></table>
<h2 class="plate">Question papers by session</h2><table class="rows"><thead><tr><th class="s">Session</th><th class="num">Working</th><th class="num">Listed by IGNOU</th><th>Share working</th></tr></thead><tbody>${Object.entries(sess).sort((a, b) => b[1].key - a[1].key).map(([k, v]) => `<tr><td class="sess">${esc(sessLabel(k))}</td><td class="num">${nf(v.ok)}</td><td class="num">${nf(v.n)}</td><td><span class="bar" aria-hidden="true"><i style="width:${(100 * v.ok / v.n).toFixed(1)}%"></i></span>${(100 * v.ok / v.n).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>` }));

// ---------- search index (lazy; only fetched when the user types) ----------
// row: [kind, code, title, href, workingPapers, inCatalog, programmeCodes, schoolStock]
const idx = [
  ...progs.map(p => ['p', p.code, p.name.replace(/\s*\([A-Z0-9_]+\)\s*$/, ''), pPath(p.code), 0, 1, '', sc(p.school), levelTags(p.name) + ' ' + p.school.name.toLowerCase(), admBy.has(p.code.toUpperCase()) ? 1 : 0]),
  ...[...courses.values()].map(c => ['c', c.code, c.title, cPath(c.code), c.papers.filter(p => p.ok).length, c.inCatalog ? 1 : 0, c.progs.map(q => q.p.code).join(' '), sc(courseSchool(c))]),
];
write('site/search.json', JSON.stringify(idx));
write('site/stats.json', JSON.stringify(stats));

// ---------- sitemap / robots ----------
const urls = ['', 'calendar.html', 'schools.html', 'centres.html', 'coverage.html', 'about.html', ...schools.map(s => `s/${s.id}.html`), ...progs.map(p => pPath(p.code)), ...[...courses.keys()].map(cPath)];
write('site/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${SITE_URL}/${u}</loc><lastmod>${day(stats.built)}</lastmod></url>`).join('\n')}</urlset>\n`);
write('site/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);

// ---------- home + about (templates with stats filled in) ----------
const shelf = `<ul class="spines">${schools.map(s => spine(s, '')).join('')}</ul>`;
for (const f of ['index', 'about']) {
  const t = fs.readFileSync(`site/_${f}.html`, 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => k === 'shelf' ? shelf : k === 'changelog' ? changelog.map(([v, d, t]) => `<li><b>${esc(v)}</b> (${esc(d)}): ${esc(t)}</li>`).join('') : esc(stats[k] ?? ''));
  const [title, desc, ...rest] = t.split('\n');
  write(`site/${f}.html`, page({ path: `${f}.html`, title, desc, root: '', tour: f === 'index' ? TOURS.home : null, body: rest.join('\n'), schema: f === 'index' ? [{ '@type': 'WebSite', '@id': SITE_URL + '/#site', url: SITE_URL + '/', name: SITE_NAME, publisher: { '@id': SITE_URL + '/#org' }, author: { '@id': person['@id'] }, potentialAction: { '@type': 'SearchAction', target: SITE_URL + '/index.html?q={q}', 'query-input': 'required name=q' } }, { '@type': 'Organization', '@id': SITE_URL + '/#org', name: SITE_NAME, url: SITE_URL + '/', founder: { '@id': person['@id'] } }, person] : [] }));
}
const unk = unmatchedMat.length;
console.log(`Built ${built} course pages, ${progs.length} programme pages, ${schools.length} school pages, ${rcData.centres.length} regional centres, ${urls.length} sitemap URLs. Materials not tied to a course code: ${unk}.`);
console.log(JSON.stringify(stats));
fs.writeFileSync('data/unmatched_materials.json', JSON.stringify(unmatchedMat.map(m => ({ title: m.title, path: m.path.join(' > '), handle: m.handle, files: m.files.length })), null, 1));
