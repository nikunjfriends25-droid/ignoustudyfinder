// Regional Centres: list from ignou.ac.in/pages/224, details from each RC's own site (rc<name>.ignou.ac.in).
// Geocodes once per PIN code via Nominatim (1 request/second, cached in data/geo/geocode_cache.json),
// so every point is "PIN-code area centroid" accuracy unless overridden by hand in data/geo/rc_overrides.json.
//   node scripts/collect_rcs.mjs   -> data/geo/regional_centres.json + .geojson
import './_setup.mjs';
import fs from 'node:fs';
import { UA } from './_check.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = async (url, tries = 3) => {
  for (let i = 1; i <= tries; i++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(40000) }); if (r.ok) return await r.text(); if (r.status === 404) return null; } catch { /* retry */ }
    await sleep(1500 * i);
  }
  return null;
};
const text = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ')
  .replace(/<br[^>]*>|<\/(p|div|li|tr|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&ndash;|&mdash;/g, '-').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'")
  .split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

// Address lines as students need them: drop officer titles, menu labels and links; stop at the PIN-code line.
const JUNK = /^(at a glance|staff|important information|study centres?( list)?|announcements|we are available at\s*:?|contact us|office location.*|(the )?(senior )?regional director.*|(dr|prof)\.? .*|.*(facebook|twitter|youtube|whats ?app|google map|e-?mail|email id).*|[-*]{5,}|\||.*\b(queries|office hours?e?|timing|closed)\b.*)$/i;
function cleanAddr(lines) {
  const out = [];
  for (let l of lines) {
    l = l.replace(/^address\s*:\s*/i, '').replace(/\s*,?\s*(email|e-mail)\s*:?\s*$/i, '').trim();
    if (!l || JUNK.test(l) || /www\.ignou|home >/i.test(l)) continue;
    out.push(l);
    if (/\b[1-8]\d{2}\s?\d{3}\b/.test(l)) break; // PIN line ends the postal address
  }
  return out;
}
const today = new Date().toISOString().slice(0, 10);
const list = await get('https://www.ignou.ac.in/pages/224');
const rcs = [...list.matchAll(/<a[^>]*href="(https?:\/\/rc[a-z0-9]+\.ignou\.ac\.in)\/?"[^>]*>\s*RC ([^<]+?)\s*</g)].map(m => ({ name: m[2].trim(), site: m[1].replace('http:', 'https:').replace('https:', 'http:') }));
console.log(`${rcs.length} regional centres listed on ignou.ac.in/pages/224`);

const cat = JSON.parse(fs.readFileSync('data/catalog.json', 'utf8'));
const progCodes = new Set(cat.schools.flatMap(s => s.programmes.map(p => p.code.toUpperCase())));
const sq = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '');
const byCode = new Map(), byName = new Map();
for (const p of cat.schools.flatMap(s => s.programmes)) {
  const add = (m, k) => { if (k) (m.get(k) || m.set(k, []).get(k)).push(p.code); };
  add(byCode, sq(p.code)); add(byName, sq(p.name.replace(/\s*\([A-Z0-9_]+\)\s*$/, '')));
}
const cache = fs.existsSync('data/geo/geocode_cache.json') ? JSON.parse(fs.readFileSync('data/geo/geocode_cache.json', 'utf8')) : {};
const overrides = fs.existsSync('data/geo/rc_overrides.json') ? JSON.parse(fs.readFileSync('data/geo/rc_overrides.json', 'utf8')) : {};

const out = [];
for (const rc of rcs) {
  const home = await get(rc.site + '/') || '';
  const addrHtml = await get(rc.site + '/address/1') || '';
  const lines = text(addrHtml);
  // The address block follows a "Contact Us" heading; menus and footers repeat the words, so require an
  // RC/IGNOU line within the next three lines.
  const ci = lines.findIndex((l, i) => /^contact us$/i.test(l) && lines.slice(i + 1, i + 4).some(x => /regional cent|ignou/i.test(x)));
  const start = ci + 1;
  const block = [];
  for (const l of lines.slice(start < 0 ? 0 : start, (start < 0 ? 0 : start) + 24)) { if (/^(alumni|working days|admission|enquiry|click here|facebook|main website|website|for rr)/i.test(l)) break; block.push(l); }
  const blockText = block.join('\n');
  // Email and phone often sit after the "Website" line that ends the address block: read them from a wider
  // window that runs to the page footer ("Alumni |").
  const wide = lines.slice(start < 0 ? 0 : start, (start < 0 ? 0 : start) + 30);
  const footer = wide.findIndex(l => /^alumni\b/i.test(l));
  const wideText = (footer > 0 ? wide.slice(0, footer) : wide).join('\n');
  let email = [...new Set((blockText + '\n' + wideText).match(/[a-z0-9._-]+@ignou\.ac\.in/gi) || [])];
  if (!email.length) email = [...new Set(lines.join('\n').match(/\brc[a-z0-9._-]*@ignou\.ac\.in/gi) || [])]; // the centre's own rc...@ address anywhere on the page
  // Phone numbers themselves (landline with STD code, or 10-digit mobile), not the label lines around them.
  const PHONE = /(?:\+91[\s-]?)?(?:\(?0\d{2,4}\)?\s*-?\s*\d{2,4}\s?\d{3,5}(?:\/\d{1,2})?|\b[6-9]\d{9}\b)/g;
  const phones = [...new Set(((blockText + '\n' + wideText).match(PHONE) || []).map(p => p.replace(/\s+/g, ' ').trim()).filter(p => p.replace(/\D/g, '').length >= 10))];
  const address = block.map(l => l.replace(/\s*e-?mail\s*:?\s*\S+@\S+/i, '').trim()).filter(l => l && !(l.match(PHONE) || []).some(p => p.replace(/\D/g, '').length >= 10) && !/@|website/i.test(l) && !/^(contact us|we are available at|the senior regional director|indira gandhi national open university)$/i.test(l));
  const pin = (blockText.match(/\b([1-8]\d{2})\s?(\d{3})\b/) || []).slice(1).join('') || null;

  // RC sites keep old static lists ("Master of Computer Applications (MCA)", "MCom", "MA(RD)").
  // Match each listed line to catalogue programmes by code (incl. revised "R" / "_NEW" variants) or by exact name.
  const progHtml = await get(rc.site + '/programmes/list') || '';
  // The code is the LAST bracket group: "Master of Arts (Economics) (MEC)" -> name "Master of Arts (Economics)", code "MEC";
  // one nested level allowed: "... ((MA(RD)))" -> "MA(RD)".
  const listed = text(progHtml).map(l => l.match(/^(.{6,})\s*\(\(?((?:[^()]|\([^()]*\)){2,20}?)\)?\)\s*$/)).filter(Boolean).map(m => ({ name: m[1].replace(/[\s(]+$/, ''), code: m[2].trim() }));
  const progs = [...new Set(listed.flatMap(({ name, code }) => { const k = sq(code); return [...(byCode.get(k) || []), ...(byCode.get(k + 'R') || []), ...(byCode.get(k + 'NEW') || []), ...(byName.get(sq(name)) || [])]; }))].sort();
  const unmatched = listed.filter(({ name, code }) => { const k = sq(code); return !byCode.has(k) && !byCode.has(k + 'R') && !byCode.has(k + 'NEW') && !byName.has(sq(name)); }).map(x => `${x.name} (${x.code})`);

  const jl = home.match(/href="([^"]+)"[^>]*>\s*(?:&nbsp;)*\s*Jurisdiction/i);
  let jurisdiction = null;
  if (jl) {
    const ju = new URL(jl[1], rc.site + '/').href;
    jurisdiction = /\.pdf$/i.test(ju) ? { url: ju, text: null } : { url: ju, text: text(await get(ju) || '').filter(l => /district|state|jurisdiction/i.test(l)).join('\n').slice(0, 2000) || null };
  }
  const lsc = (home.match(/href="([^"]+)"[^>]*>[^<]*(?:Study Cent|LSC|Learner Support)/i) || [])[1];

  const ov = overrides[rc.name] || {};
  const A = ov.address || address, P = ov.pin || pin, PH = ov.phones || phones, E = ov.email || email;
  let geo = null;
  if (ov.query) {
    const k = 'q:' + ov.query;
    if (!cache[k]) { await sleep(1100); const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&q=${encodeURIComponent(ov.query)}&limit=1`, { headers: { 'User-Agent': UA } }).then(r => r.json()).catch(() => []); cache[k] = r[0] ? { lat: +r[0].lat, lon: +r[0].lon, label: r[0].display_name } : { none: true }; fs.writeFileSync('data/geo/geocode_cache.json', JSON.stringify(cache, null, 1)); }
    if (!cache[k].none) geo = { lat: cache[k].lat, lon: cache[k].lon, accuracy: 'locality centroid (OSM Nominatim), hand-checked', matched: cache[k].label };
  }
  const pin_ = P;
  if (!geo && pin_) {
    if (!cache[pin_]) {
      await sleep(1100); // Nominatim usage policy: max 1 request/second
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&postalcode=${pin_}&limit=1`, { headers: { 'User-Agent': UA } }).then(r => r.json()).catch(() => []);
      cache[pin_] = r[0] ? { lat: +r[0].lat, lon: +r[0].lon, label: r[0].display_name } : { none: true };
      fs.writeFileSync('data/geo/geocode_cache.json', JSON.stringify(cache, null, 1));
    }
    if (!cache[pin_].none) geo = { lat: cache[pin_].lat, lon: cache[pin_].lon, accuracy: 'PIN-code area centroid (OSM Nominatim)', matched: cache[pin_].label };
  }
  out.push({ name: rc.name, site: rc.site, address: cleanAddr(A), pin: P, phones: PH, email: E, note: ov.note || null, programmes: progs, listed_unmatched: unmatched, jurisdiction, lsc_list: lsc ? new URL(lsc, rc.site + '/').href : null, geo, source_url: rc.site + '/address/1', retrieved_at: today });
  console.log(`${rc.name.padEnd(16)} pin=${pin || '-'} geo=${geo ? 'yes' : 'NO'} progs=${progs.length} juris=${jurisdiction ? 'yes' : '-'} lsc=${lsc ? 'yes' : '-'}`);
  await sleep(400);
}
fs.writeFileSync('data/geo/regional_centres.json', JSON.stringify({ retrieved_at: today, source: 'https://www.ignou.ac.in/pages/224 + each RC site', count: out.length, centres: out }, null, 1));
fs.writeFileSync('data/geo/regional_centres.geojson', JSON.stringify({ type: 'FeatureCollection', features: out.filter(r => r.geo).map(r => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [+r.geo.lon.toFixed(5), +r.geo.lat.toFixed(5)] }, properties: { name: r.name, accuracy: r.geo.accuracy } })) }));
console.log(`\n${out.length} centres; geocoded ${out.filter(r => r.geo).length}; with programmes ${out.filter(r => r.programmes.length).length}; with jurisdiction ${out.filter(r => r.jurisdiction).length}`);
