// Re-fetch each RC's contact page and confirm every email, phone and PIN we show appears there.
import './_setup.mjs';
import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync('data/geo/regional_centres.json', 'utf8'));
const ov = JSON.parse(fs.readFileSync('data/geo/rc_overrides.json', 'utf8'));
const digits = s => s.replace(/\D/g, '');
let bad = 0, checked = 0;
for (const r of d.centres) {
  const page = await fetch(r.site + '/address/1', { signal: AbortSignal.timeout(40000) }).then(x => x.text()).catch(() => '');
  const home = await fetch(r.site + '/', { signal: AbortSignal.timeout(40000) }).then(x => x.text()).catch(() => '');
  const txt = (page + home).replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&ndash;/g, ' '), dg = digits(txt), lo = txt.toLowerCase();
  const miss = [];
  for (const e of r.email) { checked++; if (!lo.includes(e.toLowerCase())) miss.push('email ' + e); }
  for (const p of r.phones) { checked++; const k = digits(p).replace(/^91(?=\d{10})/, '').slice(-8); if (!dg.includes(k)) miss.push('phone ' + p); }
  if (r.pin) { checked++; if (!dg.includes(r.pin)) miss.push('pin ' + r.pin); }
  if (miss.length) { bad += miss.length; console.log(`${r.name.padEnd(14)} not found on live page: ${miss.join('; ')}${ov[r.name] ? '  (has hand override)' : ''}`); }
  await new Promise(s => setTimeout(s, 300));
}
console.log(`\nChecked ${checked} facts across ${d.centres.length} centres: ${checked - bad} confirmed on the live pages, ${bad} not found.`);
