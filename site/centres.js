// Regional-centre finder. The HTML list works without JS; this adds the map and one search box:
//  - a programme (code or name; suggestions from IGNOU's admission portal) shortlists the regional centres where it is
//    offered, each with the study centres for that programme (adm/<CODE>.json, loaded only when picked);
//  - anything else matches a centre's name, state, city or address.
// window.RC rows: [name, lat, lon, state, address, email, site]; window.OSC (overseas study centres): [id, place, lat, lon, address, email]
const box = document.getElementById('prog'), count = document.getElementById('count'), sugg = document.getElementById('sugg');
const items = [...document.querySelectorAll('.rcs > li')];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rcKey = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '').replace('AIZWAL', 'AIZAWL').replace('VISHAKHAPATNAM', 'VISAKHAPATNAM').replace(/^DELHI(\d).*/, 'DELHI$1').replace(/^KOLKATTA$/, 'KOLKATA');
const slug = s => String(s).replace(/[<>:"/\\|?*\s]+/g, '_');
let pins = [];
if (window.L) {
  const map = L.map('map', { scrollWheelZoom: false, zoomSnap: 0.5 }).setView([22.6, 80.5], 4.5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(map);
  pins = window.RC.map(([name, lat, lon, state, addr, email, site]) => {
    const m = L.marker([lat, lon], { icon: L.divIcon({ className: 'pin', iconSize: [14, 14] }), title: 'RC ' + name, keyboard: true })
      .bindPopup(`<b>${esc(name)}</b>${esc(addr)}<br>${email ? `<a href="mailto:${esc(email)}">${esc(email)}</a><br>` : ''}<a href="${esc(site)}" target="_blank" rel="noopener">RC website</a>`).addTo(map);
    return { m, k: rcKey(name), cls: 'pin', text: (name + ' ' + state + ' ' + addr).toLowerCase() };
  });
  for (const [id, place, lat, lon, addr, email] of window.OSC || []) {
    const m = L.marker([lat, lon], { icon: L.divIcon({ className: 'pin os', iconSize: [14, 14] }), title: 'Overseas study centre ' + place, keyboard: true })
      .bindPopup(`<b>${esc(place)}</b>Overseas study centre ${esc(id)}<br>${esc(addr)}${email ? `<br><a href="mailto:${esc(email)}">${esc(email)}</a>` : ''}`).addTo(map);
    pins.push({ m, k: id, cls: 'pin os', text: (place + ' ' + addr).toLowerCase() });
  }
  // India's outline and state lines (Survey of India via india-geodata), drawn under the pins
  fetch('india.geojson').then(r => r.json()).then(g => L.geoJSON(g, { interactive: false, style: f => ({ className: f.properties.kind === 'country' ? 'in-c' : 'in-s' }), attribution: 'Boundaries: Survey of India via <a href="https://github.com/yashveeeeeeer/india-geodata" target="_blank" rel="noopener">india-geodata</a>' }).addTo(map)).catch(() => {});
}
const setPin = (p, on) => { p.m.setIcon(L.divIcon({ className: on ? p.cls : p.cls + ' dim', iconSize: on ? [14, 14] : [9, 9] })); p.m.setZIndexOffset(on ? 1000 : 0); };
let progIndex = null, loadingIdx = null;
const loadIndex = () => loadingIdx ||= fetch('adm/index.json').then(r => r.json()).then(d => { progIndex = d; }).catch(() => { loadingIdx = null; });
const clearLists = () => document.querySelectorAll('#list .lscs').forEach(e => e.remove());

async function apply() {
  const raw = box.value.trim(), code = raw.split(' · ')[0].trim().toUpperCase();
  clearLists();
  await loadIndex();
  const prog = progIndex?.p.find(([c]) => c.toUpperCase() === code);
  if (prog) {
    let data = null;
    try { data = await fetch(`adm/${slug(prog[0])}.json`).then(r => r.json()); } catch { /* offline */ }
    if (!data) { count.textContent = 'Could not load the centre list. Check your connection and try again.'; return; }
    const keys = new Set(Object.keys(data));
    let n = 0, lsc = 0;
    items.forEach(li => {
      const ok = keys.has(li.dataset.k); li.hidden = !ok; if (!ok) return; n++;
      const ls = data[li.dataset.k]; lsc += ls.length;
      const atRc = ls.length === 1 && /regional cent/i.test(ls[0][1]);
      li.insertAdjacentHTML('beforeend', `<div class="lscs"><b>${esc(prog[0])} here: ${atRc ? `at the regional centre itself (study centre ${esc(ls[0][0])})` : `${ls.length} study ${ls.length === 1 ? 'centre' : 'centres'}`}</b>${atRc ? '' : `<ul>${ls.map(([c, nm]) => `<li><span class="lsc">${esc(c)}</span> ${esc(nm)}</li>`).join('')}</ul>`}</div>`);
    });
    pins.forEach(p => setPin(p, keys.has(p.k)));
    count.innerHTML = `<b>${esc(prog[0])}</b> (${esc(prog[1])}) is open for admission at <b>${n} regional ${n === 1 ? 'centre' : 'centres'}</b> and <b>${lsc} study ${lsc === 1 ? 'centre' : 'centres'}</b>, according to <a href="https://ignouadmission.samarth.edu.in/index.php/site/programmes" target="_blank" rel="noopener">IGNOU's admission portal</a> (checked ${esc(progIndex.retrieved_at)}). <a href="p/${esc(slug(prog[0]))}.html">Programme page</a>`;
  } else {
    const q = raw.toLowerCase();
    let n = 0;
    items.forEach(li => { const ok = !li.hasAttribute('data-extra') && (!q || li.textContent.toLowerCase().includes(q)); li.hidden = !ok; if (ok) n++; });
    pins.forEach(p => setPin(p, !q || p.text.includes(q)));
    count.innerHTML = !q ? '' : n ? `${n} centre${n > 1 ? 's match' : ' matches'} "${esc(raw)}".` : `No centre or programme matches "${esc(raw)}". Try a programme code (like MAWGSR), a word from its name, or your state.`;
  }
  history.replaceState(null, '', raw ? '?q=' + encodeURIComponent(prog ? prog[0] : raw) : location.pathname);
}

// Suggestions: programmes (from the admission portal) first when the text looks like one, plus centre names and states.
const places = [...new Set([...items.filter(li => !li.hasAttribute('data-extra')).map(li => li.querySelector('h3').textContent), ...items.map(li => (li.querySelector('h3 + .mute') || {}).textContent).filter(t => t && !/admission portal/i.test(t))])].sort();
let shown = [], active = -1;
function openSugg() {
  const q = box.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
  const progs = progIndex ? progIndex.p.filter(([c, n]) => !q || words.every(w => (c + ' ' + n).toLowerCase().includes(w))).map(([c, n]) => ({ v: `${c} · ${n}`, h: `<b>${esc(c)}</b> ${esc(n)}` })) : [];
  const pl = places.filter(o => !q || o.toLowerCase().includes(q)).map(o => ({ v: o, h: `${esc(o)} <span class="mute">place</span>` }));
  shown = (q ? [...progs.slice(0, 9), ...pl.slice(0, 4)] : [...pl.slice(0, 6), ...progs.slice(0, 6)]).slice(0, 12); active = -1;
  sugg.innerHTML = shown.map((o, i) => `<li role="option" id="sg${i}" data-i="${i}">${o.h}</li>`).join('');
  sugg.hidden = !shown.length; box.setAttribute('aria-expanded', String(!sugg.hidden));
}
const closeSugg = () => { sugg.hidden = true; box.setAttribute('aria-expanded', 'false'); box.removeAttribute('aria-activedescendant'); };
const pick = i => { box.value = shown[i].v; closeSugg(); apply(); };
const mark = i => { [...sugg.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i))); active = i; if (i >= 0) { box.setAttribute('aria-activedescendant', 'sg' + i); sugg.children[i].scrollIntoView({ block: 'nearest' }); } };
box.addEventListener('focus', () => { loadIndex().then(openSugg); openSugg(); });
box.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); if (sugg.hidden) openSugg(); mark(Math.min(active + 1, shown.length - 1)); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(active - 1, 0)); }
  else if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) pick(active); else { closeSugg(); apply(); } }
  else if (e.key === 'Escape') closeSugg();
});
sugg.addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
document.addEventListener('click', e => { if (!e.target.closest('.combo')) closeSugg(); });
let t; box.addEventListener('input', () => { openSugg(); clearTimeout(t); t = setTimeout(apply, 250); });
const pre = new URLSearchParams(location.search).get('q');
if (pre) { box.value = pre; apply(); }
