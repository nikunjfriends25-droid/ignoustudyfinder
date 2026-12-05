// IGNOU's overseas study centres, from the list linked on www.ignou.ac.in/pages/180 (a PDF table, read by osc_cells.py).
//   node scripts/collect_osc.mjs   -> data/geo/overseas_centres.json
// Map points are placed by hand at the town or locality named in the address (below); a new centre is listed but not
// mapped until it gets a point here.
import './_setup.mjs';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const PAGE = 'https://www.ignou.ac.in/pages/180';
const AT = { // [lat, lon, where]
  ID5102: [24.4539, 54.3773, 'Abu Dhabi'], ID5104: [25.3600, 55.3900, 'Al Nabba, Sharjah'], ID5509: [25.3570, 55.3960, 'Al Nabba, Sharjah'],
  ID5600: [25.6900, 55.7800, 'Al Hamra, Ras Al Khaimah'], ID5706: [29.3339, 48.0761, 'Salmiya'], ID5905: [23.6150, 58.5650, 'Muttrah, Muscat'],
  ID5906: [23.5990, 58.5450, 'Ruwi, Muscat'], ID5907: [23.6020, 58.5300, 'Wattayah, Muscat'], ID6001: [26.2285, 50.5860, 'Manama'],
  ID6002: [26.2170, 50.5700, 'Al Suqayyah, Manama'], ID6101: [21.5300, 39.2050, 'Mishrifah, Jeddah'], ID6102: [24.6950, 46.6850, 'Olaya, Riyadh'],
  ID7202: [-20.2350, 57.4960, 'Reduit'], ID8105: [9.0300, 38.7400, 'Addis Ababa'], ID8203: [5.3480, -3.9900, 'Cocody, Abidjan'],
  ID9202: [42.8746, 74.5698, 'Bishkek'], ID9301: [1.3030, 103.8530, 'Sim Lim Square, Singapore'], ID9308: [1.3070, 103.8570, 'Jalan Besar, Singapore'],
  ID9401: [-1.2850, 36.8240, 'Nairobi centre'], ID9602: [27.6980, 85.3480, 'Sinamangal, Kathmandu'], ID9604: [27.6730, 85.3130, 'Jawalakhel, Lalitpur'],
  ID9702: [7.0917, 79.9990, 'Gampaha'], ID9710: [34.5180, 69.1500, 'Kart-e Char, Kabul'], ID4001: [6.8013, -58.1551, 'Georgetown'],
};
const html = await (await fetch(PAGE, { signal: AbortSignal.timeout(60000) })).text();
const abs = h => h && new URL(h.replace(/&amp;/g, '&'), PAGE).href;
const link = re => abs((html.match(re) || [])[1]);
const pdfUrl = link(/href="([^"]*\/osc\/[^"]+\.pdf)"/i);
if (!pdfUrl) throw new Error('No overseas centre list on ' + PAGE);
const tmp = os.tmpdir() + '/ignou_osc.pdf';
fs.writeFileSync(tmp, Buffer.from(await (await fetch(pdfUrl, { signal: AbortSignal.timeout(120000) })).arrayBuffer()));
const PY = ['.venv/Scripts/python.exe', '.venv/bin/python', 'python3', 'python'].find(p => { try { execFileSync(p, ['-c', 'import pdfplumber'], { stdio: 'ignore' }); return true; } catch { return false; } });
if (!PY) throw new Error('Needs Python with pdfplumber');
const rows = JSON.parse(execFileSync(PY, ['scripts/osc_cells.py', tmp], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }));

// The details cell is the PDF's wrapped lines: rejoin them into the address, then one line per phone / e-mail / contact.
const NEW = /^(Tel|Tele|Ph|Phone|Mob|Mobile|Landline|whats ?app|Hotline|Fax|E-?mail|Email|Website|Contact|Mr\.|Mrs|Ms\.|Dr\.|\+\d)/i;
const centres = rows.map(([, idPlace, details, progs]) => {
  const [, id, place] = idPlace.replace(/\n/g, ' ').match(/(ID\d+),?\s*(.*)/);
  const lines = [];
  for (const l of details.split('\n').map(s => s.trim()).filter(Boolean)) {
    if (lines.length && !NEW.test(l)) lines[lines.length - 1] += (/[-(]$/.test(lines[lines.length - 1]) ? '' : ' ') + l; else lines.push(l);
  }
  const fresh = /click to see/i.test(progs), at = AT[id];
  return { id, place: place.trim(), lines, existing_only: !fresh, programmes: fresh ? '' : progs.replace(/\s+/g, ' ').trim(), ...(at ? { lat: at[0], lon: at[1], placed_at: at[2] } : {}) };
});
if (centres.length < 10) throw new Error(`Only ${centres.length} centres read; keeping the previous list`);
const out = {
  source: pdfUrl, page: PAGE, retrieved_at: new Date().toISOString().slice(0, 10),
  updated_on: (decodeURIComponent(pdfUrl).match(/updated-on-([\d-]+)/i) || [, ''])[1].replace(/-/g, '.'),
  programmes_pdf: link(/href="([^"]*Programme-on-offer[^"]*\.pdf)"/i) || null, fee_pdf: link(/href="([^"]*Programme-Fee[^"]*\.pdf)"/i) || null,
  centres,
};
fs.writeFileSync('data/geo/overseas_centres.json', JSON.stringify(out, null, 1));
console.log(`${centres.length} overseas centres (${centres.filter(c => c.existing_only).length} for existing students only); not mapped: ${centres.filter(c => !c.lat).map(c => c.id).join(', ') || 'none'}`);
