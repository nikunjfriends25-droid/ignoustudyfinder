// Big month calendar: one month at a time, ‹ › / arrow keys / swipe to move, tap a date for a pop-up of that day's
// IGNOU dates and exam periods. Data: window.CAL = { today, events:[{d,k,c,t,u,q}], periods:[{s,e,t,u}] }.
const C = window.CAL, grid = document.getElementById('bc-grid'), title = document.getElementById('bc-title');
const pop = document.getElementById('bc-pop'), popH = document.getElementById('bc-pop-h'), popB = document.getElementById('bc-pop-body');
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const DAYS = 'Mon Tue Wed Thu Fri Sat Sun'.split(' ');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = n => String(n).padStart(2, '0');
const byDay = new Map(); for (const e of C.events) (byDay.get(e.d) || byDay.set(e.d, []).get(e.d)).push(e);
// a period marks only the days its date sheet actually schedules (falls back to the whole range)
const periodsOn = d => C.periods.filter(p => p.days ? p.days.includes(d) : d >= p.s && d <= p.e);
const nice = d => { const [y, m, dd] = d.split('-').map(Number); return `${dd} ${MONTHS[m - 1]} ${y}`; };
let [y, m] = (/^\d{4}-\d{2}$/.test(new URLSearchParams(location.search).get('m') || '') ? new URLSearchParams(location.search).get('m') : C.today).split('-').map(Number); m--; // ?m=2027-01 opens that month

function render() {
  title.textContent = `${MONTHS[m]} ${y}`;
  const first = new Date(Date.UTC(y, m, 1)), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), lead = (first.getUTCDay() + 6) % 7;
  let h = DAYS.map(d => `<div class="bc-dow" role="columnheader">${d}</div>`).join('') + '<div class="bc-pad"></div>'.repeat(lead);
  for (let i = 1; i <= days; i++) {
    const d = `${y}-${pad(m + 1)}-${pad(i)}`, ev = byDay.get(d) || [], my = mine ? (mine.get(d) || []) : null, ex = mine ? [] : periodsOn(d);
    const cls = ['bc-day', ev.length && 'ev', (ex.length || my?.length) && 'ex', my?.length && 'mine', d === C.today && 'td', d < C.today && 'past'].filter(Boolean).join(' ');
    if (my) { // filtered: each of the chosen programme's papers on its own exam day
      const ch = my.map(x => `<span class="chip exm" title="${esc(x.code + ' ' + x.title)}">${esc(x.code)}${x.ses ? ' · ' + (x.ses === 'M' ? 'AM' : 'PM') : ''}</span>`).concat(ev.map(e => `<span class="chip">${esc(e.k)}: ${esc(e.c)}</span>`));
      h += `<button type="button" class="${cls}" data-d="${d}" aria-label="${esc(nice(d) + (my.length ? ', exams: ' + my.map(x => x.code).join(', ') : ''))}"><span class="n">${i}</span>${ch.slice(0, 3).join('')}${ch.length > 3 ? `<span class="chip more">+${ch.length - 3} more</span>` : ''}</button>`;
      continue;
    }
    // exam periods are named on every day they cover (main term-end exams first), then IGNOU's dated items
    const exs = [...new Set(ex.sort((a, b) => (a.l !== 'Term-end exams') - (b.l !== 'Term-end exams')).map(p => p.l))];
    const short = l => l.replace(' (Guyana)', '').replace('e-Vidya Bharti', 'e-Vidya');
    const items = [...exs.map(l => `<span class="chip exm" title="${esc(l)}">${esc(short(l))}</span>`), ...ev.map(e => `<span class="chip">${esc(e.k)}: ${esc(e.c)}</span>`)];
    const chips = items.slice(0, 3).join('') + (items.length > 3 ? `<span class="chip more">+${items.length - 3} more</span>` : '');
    const label = `${nice(d)}${ev.length ? `, ${ev.length} IGNOU date${ev.length > 1 ? 's' : ''}` : ''}${ex.length ? ', exam period' : ''}`;
    h += `<button type="button" class="${cls}" data-d="${d}" aria-label="${esc(label)}"><span class="n">${i}</span>${chips}</button>`;
  }
  grid.innerHTML = h;
}
function open(d) {
  const ev = byDay.get(d) || [], ex = mine ? [] : periodsOn(d), my = mine ? (mine.get(d) || []) : [];
  popH.textContent = nice(d);
  popB.innerHTML = (ev.length || ex.length || my.length)
    ? my.map(x => `<div class="it"><b>${esc(x.code)} exam${x.ses ? `, ${x.ses === 'M' ? 'morning (10 AM to 1 PM)' : 'evening (2 PM to 5 PM)'}` : ''}</b>${esc(x.title)} <small>${esc(x.lab)}. <a href="${esc(x.url)}" rel="nofollow noopener" target="_blank">Date sheet</a> · <a href="c/${esc(x.code)}.html">Past papers</a></small></div>`).join('') + ev.map(e => `<div class="it"><b>${esc(e.k)}: ${esc(e.c)}</b><a href="${esc(e.u)}" rel="nofollow noopener" target="_blank">${esc(e.t)}</a><small>IGNOU says: "${esc(e.q)}."</small></div>`).join('')
      + ex.map(p => `<div class="it"><b>${esc(p.l)}: ${nice(p.s)} to ${nice(p.e)}</b><a href="${esc(p.u)}" rel="nofollow noopener" target="_blank">${esc(p.t)}</a><small>Check your own course's exam date in the date sheet.</small></div>`).join('')
      + '<p class="mute">Always confirm in IGNOU\'s notice before you act.</p>'
    : '<p class="mute">No IGNOU dates found for this day.</p>';
  if (pop.showModal) pop.showModal(); else pop.setAttribute('open', '');
}
const move = k => { m += k; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } render(); };
document.getElementById('bc-prev').onclick = () => move(-1);
document.getElementById('bc-next').onclick = () => move(1);
document.getElementById('bc-today').onclick = () => { [y, m] = C.today.split('-').map(Number); m--; render(); };
grid.addEventListener('click', e => { const b = e.target.closest('.bc-day'); if (b) open(b.dataset.d); });
document.addEventListener('keydown', e => { if (pop.open || document.querySelector('.tour-card') || /input|textarea/i.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1); });
pop.addEventListener('click', e => { if (e.target === pop) pop.close(); }); // tap outside closes
let x0 = null;
grid.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
grid.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1); x0 = null; }, { passive: true });
render();

// ---- filter: one programme or course -> its own exam dates (lazy data: cal/sched.json, cal/prog.json, cal/courses.json)
var mine = null;
const q = document.getElementById('calq'), qs = document.getElementById('calsugg'), mineBox = document.getElementById('mine'), clr = document.getElementById('calclear');
let D = null, loadingD = null;
const loadD = () => loadingD ||= Promise.all(['cal/sched.json', 'cal/prog.json', 'cal/courses.json'].map(u => fetch(u).then(r => r.json()))).then(([sched, prog, ctitle]) => { D = { sched, prog, ctitle }; }).catch(() => { loadingD = null; });
const norm = s => { const t = String(s).toUpperCase().replace(/\s+/g, '').replace(/[‐-―]/g, '-'); const m = t.match(/^([A-Z]+(?:-[A-Z]+)*)-?0*(\d{1,4})([A-Z]*)$/); return m ? `${m[1]}-${String(+m[2]).padStart(3, '0')}${m[3]}` : t; };
// year / semester buttons (shown under the search bar once a programme is picked)
const perBar = document.getElementById('perbar');
let curVal = '', curPer = '';
const perKey = p => { const m = String(p).match(/^(Year|Semester) (\d+)$/); return m ? (m[1] === 'Year' ? 0 : 1) * 100 + +m[2] : 999; };
function choose(val, per = '') {
  curVal = val; curPer = per;
  const code = val.split(' · ')[0].trim(), up = code.toUpperCase();
  let list = null, label = '';
  if (D.prog[up]) { list = D.prog[up][1]; label = `${up}: ${D.prog[up][0]}`; }
  else { const c = norm(code); if (D.ctitle[c] || D.sched[c]) { list = [[c, D.ctitle[c] || '']]; label = c + (D.ctitle[c] ? ': ' + D.ctitle[c] : ''); } }
  if (!list) { mineBox.innerHTML = `<p class="note">No programme or course "${esc(val)}" found. Try its code, like MAWGSR or MWG-101.</p>`; perBar.innerHTML = ''; return; }
  // follow the programme's main plan (years or semesters); a stray row of the other kind is IGNOU's oddity, not a filter
  const kinds = list.map(x => (x[2] || '').split(' ')[0]).filter(Boolean), main = kinds.filter(k => k === 'Year').length >= kinds.filter(k => k === 'Semester').length ? 'Year' : 'Semester';
  const pers = [...new Set(list.map(x => x[2]).filter(p => p && p.startsWith(main)))].sort((a, b) => perKey(a) - perKey(b));
  perBar.innerHTML = pers.length > 1 ? `<span class="lab">Show</span>` + ['', ...pers].map(p => `<button type="button" class="per${p === per ? ' on' : ''}" data-per="${esc(p)}" aria-pressed="${p === per}">${esc(p || 'All')}</button>`).join('') : '';
  if (per) { list = list.filter(x => x[2] === per); label += ` · ${per}`; }
  mine = new Map(); const rows = [], none = [];
  for (const [c, t] of list) { const ds = D.sched[c]; if (!ds) { none.push(c); continue; } for (const [d, ses, lab, url] of ds) { (mine.get(d) || mine.set(d, []).get(d)).push({ code: c, title: t, ses, lab, url }); rows.push({ d, c, t, ses, lab, url }); } }
  rows.sort((a, b) => a.d.localeCompare(b.d) || a.ses.localeCompare(b.ses));
  mineBox.innerHTML = `<h2 class="plate">Exam dates: ${esc(label)} <b>${rows.length} papers</b></h2>` + (rows.length ? `<table class="rows cal">${rows.map(r => `<tr><td class="sess">${nice(r.d)}<small class="left" data-d="${r.d}"></small></td><td class="what"><b>${esc(r.c)}</b> ${esc(r.t)}<small>${r.ses ? (r.ses === 'M' ? 'Morning, 10 AM to 1 PM' : 'Evening, 2 PM to 5 PM') + ' · ' : ''}${esc(r.lab)} · <a href="${esc(r.url)}" rel="nofollow noopener" target="_blank">IGNOU date sheet</a></small></td></tr>`).join('')}</table>` : '<p class="note">None of these courses is on the current date sheets.</p>')
    + (none.length && rows.length ? `<p class="mute">Not on the current date sheets: ${none.map(esc).join(', ')}. These may be project, practical or elective courses, or not examined this session.</p>` : '')
    + '<p class="mute">Read from the cells of IGNOU\'s date-sheet PDFs. Always confirm your date and centre on your hall ticket.</p>';
  for (const s of mineBox.querySelectorAll('.left[data-d]')) { const n = Math.round((new Date(s.dataset.d + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5); s.textContent = n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 ? 'in ' + n + ' days' : 'done'; }
  if (rows[0]) { [y, m] = rows.find(r => r.d >= C.today)?.d.split('-').map(Number) || rows[0].d.split('-').map(Number); m--; }
  clr.disabled = false; render();
  history.replaceState(null, '', '?for=' + encodeURIComponent(list.length > 1 ? up : list[0][0]));
}
clr.onclick = () => { mine = null; mineBox.innerHTML = ''; perBar.innerHTML = ''; q.value = ''; curVal = ''; curPer = ''; clr.disabled = true; closeS(); [y, m] = C.today.split('-').map(Number); m--; render(); history.replaceState(null, '', location.pathname); q.focus(); };
q.addEventListener('input', () => { clr.disabled = !q.value && !mine; });
let sh = [], act = -1;
function sugg() {
  if (!D) return;
  const t = q.value.trim().toLowerCase(), w = t.split(/\s+/).filter(Boolean);
  const P = Object.entries(D.prog).filter(([c, [n]]) => w.every(x => (c + ' ' + n).toLowerCase().includes(x))).map(([c, [n]]) => ({ v: `${c} · ${n}`, h: `<b>${esc(c)}</b> ${esc(n)}` }));
  const K = t.length >= 3 ? Object.entries(D.ctitle).filter(([c, n]) => w.every(x => (c + ' ' + n).toLowerCase().includes(x) || c.replace('-', '').toLowerCase().includes(x))).map(([c, n]) => ({ v: `${c} · ${n}`, h: `<b>${esc(c)}</b> ${esc(n)} <span class="mute">course</span>` })) : [];
  sh = (t ? [...P.slice(0, 8), ...K.slice(0, 5)] : P.slice(0, 10)); act = -1;
  qs.innerHTML = sh.map((o, i) => `<li role="option" id="cs${i}" data-i="${i}">${o.h}</li>`).join(''); qs.hidden = !sh.length; q.setAttribute('aria-expanded', String(!qs.hidden));
}
const closeS = () => { qs.hidden = true; q.setAttribute('aria-expanded', 'false'); };
q.addEventListener('focus', () => loadD().then(sugg));
q.addEventListener('input', () => loadD().then(sugg));
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); act = Math.min(act + 1, sh.length - 1); [...qs.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === act))); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(act - 1, 0); [...qs.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === act))); }
  else if (e.key === 'Enter') { e.preventDefault(); const v = act >= 0 ? sh[act].v : q.value; q.value = v; closeS(); loadD().then(() => choose(v)); }
  else if (e.key === 'Escape') closeS();
});
qs.addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); q.value = sh[+li.dataset.i].v; closeS(); loadD().then(() => choose(q.value)); } });
document.addEventListener('click', e => { if (!e.target.closest('.calf')) closeS(); });
const pre = new URLSearchParams(location.search).get('for');
if (pre) { q.value = pre; loadD().then(() => choose(pre)); }
perBar.addEventListener('click', e => { const b = e.target.closest('button[data-per]'); if (b) choose(curVal, b.dataset.per); });
