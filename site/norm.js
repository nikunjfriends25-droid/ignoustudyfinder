// Course-code normalisation, shared by the build scripts (Node) and the site search (browser).
// parseCode('ACS-01_ORIYA') -> { base: 'ACS-001', codes: ['ACS-001'], variant: 'ORIYA' }
// Never drops information: anything that is not the course code is kept as `variant`.
const TOKEN = /([A-Z]+(?:-[A-Z]+)*)-?0*(\d{1,4})(?!\d)/g;
const pad = n => n.padStart(3, '0');

export function clean(raw) {
  let s = String(raw);
  try { s = decodeURIComponent(s); } catch { /* already decoded */ }
  return s.replace(/\.pdf$/i, '').toUpperCase().replace(/[‐-―]/g, '-').replace(/\s+/g, '');
}

// Simple form for typed search input and catalogue codes: 'mwg 1' -> 'MWG-001'
export function normCode(raw) {
  const s = clean(raw);
  const m = s.match(/^([A-Z]+(?:-[A-Z]+)*)-?0*(\d{1,4})([A-Z()*]*)$/);
  return m ? `${m[1]}-${pad(m[2])}${m[3]}` : s;
}

export function parseCode(raw) {
  const s = clean(raw).replace(/^\d{2}(?=[A-Z]{2})/, ''); // '26BLIE-227' -> session-year prefix
  const toks = [...s.matchAll(TOKEN)];
  if (!toks.length) return { base: s, codes: [s], variant: '' };
  // Extra tokens with a one-letter prefix are set/part markers ("BCSL-034-S4" = set 4), not other courses.
  const codes = toks.filter((t, i) => i === 0 || t[1].length >= 2).map(t => `${t[1]}-${pad(t[2])}`);
  const variant = (s.slice(0, toks[0].index) + ' ' + s.slice(toks[0].index + toks[0][0].length))
    .replace(/[()_,\s]+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '').replace(/\s*-\s*/g, '-');
  return { base: codes[0], codes: [...new Set(codes)], variant };
}

// Run: node site/norm.js  -> self-check
if (typeof process !== 'undefined' && /norm.js$/.test(process.argv?.[1] || '')) {
  const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
  eq(normCode('mwg 1'), 'MWG-001'); eq(normCode('MWG-101'), 'MWG-101'); eq(normCode('MVPP-004*'), 'MVPP-004*');
  eq(normCode('NMN–101'), 'NMN-101'); eq(normCode('37226'), '37226');
  eq(parseCode('ACS-01_ORIYA.pdf'), { base: 'ACS-001', codes: ['ACS-001'], variant: 'ORIYA' });
  eq(parseCode('ACS-001(ORIYA)').variant, 'ORIYA');
  eq(parseCode('ACS-001ORIA').variant, 'ORIA');
  eq(parseCode('26 BLIE-227(I)-S-1.pdf').base, 'BLIE-227');
  eq(parseCode('BEVAE-181EVB-MCQ'), { base: 'BEVAE-181', codes: ['BEVAE-181'], variant: 'EVB-MCQ' });
  eq(parseCode('BCS-011-BCS-111').codes, ['BCS-011', 'BCS-111']);
  eq(parseCode('BCOE-108-ECO-08').codes, ['BCOE-108', 'ECO-008']);
  eq(parseCode('CNS-AHL-001').base, 'CNS-AHL-001');
  eq(parseCode('37226'), { base: '37226', codes: ['37226'], variant: '' });
  console.log('norm.js self-check OK');
}
