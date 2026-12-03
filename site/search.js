// Client-side search. search.json is fetched only when the user focuses or types (keeps first load tiny).
// Row: [kind 'c'|'p', code, title, href, workingPapers, inCatalog, programmeCodes, schoolStockClass, keywords]
import { normCode, clean } from './norm.js';
const q = document.getElementById('q'), out = document.getElementById('results'), pv = document.getElementById('preview');
let idx = null, loading = null;
const load = () => loading ||= fetch('search.json').then(r => r.json()).then(d => {
  idx = d.map(r => ({ r, code: clean(r[1]), ncode: normCode(r[1]), squash: clean(r[1]).replace(/[^A-Z0-9]/g, ''), title: (r[2] || '').toLowerCase(), progs: (r[6] || '').toUpperCase(),
    words: [...new Set(words([r[1], r[2], r[6], r[8]].join(' ')))] }));
}).catch(() => { loading = null; out.innerHTML = '<p class="empty">Search could not load. Check your connection and type again, or browse by school below.</p>'; });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// one edit (insert/delete/substitute) apart: cheap typo tolerance for codes
const near = (a, b) => { if (Math.abs(a.length - b.length) > 1 || !a || !b) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; };

// Words: lowercase, plural-tolerant ("masters" = "master", "studies" = "study"), small words ignored.
const STOP = new Set(['of', 'and', 'in', 'the', 'for', 'to', 'a', 'an', 'on', 'with', 'course', 'courses', 'programme', 'programmes', 'ignou']);
const stem = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
const words = t => String(t || '').toLowerCase().replace(/m\.\s?a\.?/g, 'ma ').split(/[^a-z0-9+]+/).filter(w => w && !STOP.has(w)).map(stem);

function score(e, raw) {
  const n = normCode(raw), c = clean(raw), sq = c.replace(/[^A-Z0-9]/g, '');
  if (e.ncode === n || e.code === c) return 100;
  if (sq.length >= 2 && e.squash.startsWith(sq)) return 80 - (e.squash.length - sq.length);
  if (e.r[0] === 'c' && sq.length >= 3 && e.progs.split(' ').includes(c)) return 50;
  // any words: every typed word must start some word of the title, code, programme or level ("gender", "masters computer", "phd")
  const qw = words(raw);
  if (qw.length && qw.every(w => e.words.some(x => x.startsWith(w)))) {
    const whole = qw.filter(w => e.words.includes(w)).length;
    return 40 + whole * 2 + (e.title.startsWith(qw[0]) ? 3 : 0) + (e.r[0] === 'p' && !/\d/.test(raw) ? 6 : 0) + (e.r[5] ? 1 : 0);
  }
  if (sq.length >= 4 && near(e.squash, sq)) return 30;
  return 0;
}
// Signature: the typed text is shown normalised, one character per exam-form cell ("mwg 1" -> M W G - 0 0 1).
function preview(raw) {
  if (!raw.trim()) { pv.innerHTML = ''; return; }
  const n = normCode(raw);
  const looksLikeCode = /^[A-Z]+(-[A-Z]+)*-\d{3}/.test(n);
  if (!looksLikeCode) { pv.innerHTML = ''; return; } // word searches ("gender") get no empty code boxes
  const chars = looksLikeCode ? [...n] : [];
  const cellsN = Math.max(7, chars.length);
  pv.innerHTML = `<span class="cells">${Array.from({ length: cellsN }, (_, i) => `<span class="cell${chars[i] === '-' ? ' d' : ''}${chars[i] ? ' f' : ' e'}">${chars[i] ? esc(chars[i]) : '0'}</span>`).join('')}</span>${looksLikeCode && clean(raw) !== n ? `<small>searching as ${esc(n)}</small>` : ''}`;
}
function render(raw) {
  if (!raw.trim()) { out.innerHTML = ''; return; }
  // ink the typed characters into each result's code plate ("mwg 1" inks M W G - 0 0 1 of MWG-001/MWG-101)
  const want = (/^[A-Z]+(-[A-Z]+)*-\d{3}/.test(normCode(raw)) ? normCode(raw) : clean(raw)).replace(/[^A-Z0-9]/g, '');
  const ink = code => { let k = 0; return [...code].map(ch => { if (/[A-Z0-9]/i.test(ch) && k < want.length && ch.toUpperCase() === want[k]) { k++; return `<mark>${esc(ch)}</mark>`; } if (/[A-Z0-9]/i.test(ch)) k = want.length; return esc(ch); }).join('').replace(/<\/mark><mark>/g, ''); };
  const hits = idx.map(e => [score(e, raw), e]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1].code.localeCompare(b[1].code));
  const group = (k, label) => {
    const all = hits.filter(h => h[1].r[0] === k), g = all.slice(0, k === 'c' ? 25 : 12);
    if (!g.length) return '';
    return `<h2 class="rhead">${label} <small>${all.length > g.length ? `top ${g.length} of ${all.length}, add a word to narrow` : all.length}</small></h2><ul class="res">${g.map(([, e]) => { const r = e.r; const sub = k === 'c' ? `${r[4] ? `<span class="stamp ok">${r[4]} working papers</span>` : '<span class="stamp gap">No working paper</span>'} ${r[5] ? esc(r[6].split(' ').slice(0, 3).join(' · ')) : 'Not in current catalogue'}` : 'Programme: all its courses'; return `<li><a href="${esc(r[3])}"><span class="sw ${esc(r[7])}">${ink(r[1])}</span><span class="rt"><b>${esc(r[2] || r[1])}</b><small>${sub}</small></span></a></li>`; }).join('')}</ul>`;
  };
  const codeLike = /\d/.test(raw);
  out.innerHTML = (codeLike ? group('c', 'Courses') + group('p', 'Programmes') : group('p', 'Programmes') + group('c', 'Courses')) || `<p class="empty">Nothing matches <b>${esc(raw)}</b>. Check the code on your ID card or assignment (for example <b>MWG-101</b>), or try a different word.</p>`;
}
let t;
const go = async () => { preview(q.value); await load(); if (idx) render(q.value); history.replaceState(null, '', q.value ? '?q=' + encodeURIComponent(q.value) : location.pathname); };
q.addEventListener('input', () => { preview(q.value); clearTimeout(t); t = setTimeout(go, 120); });
q.addEventListener('focus', load, { once: true });
preview('');
const pre = new URLSearchParams(location.search).get('q');
if (pre) { q.value = pre; go(); }
