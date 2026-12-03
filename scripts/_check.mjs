// The one link test used everywhere: a ranged GET for the first 1 KB, which must return 200/206 AND start
// with the right file signature. IGNOU answers 200 + application/pdf + 0 bytes for missing files, so a
// status code alone proves nothing.
export const UA = 'Mozilla/5.0 (compatible; ignou-study-link-checker; +https://github.com/nikunjfriends25-droid/ignoustudyfinder)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SIG = { pdf: b => b.subarray(0, 5).toString('latin1') === '%PDF-', zip: b => b[0] === 0x50 && b[1] === 0x4b, rar: b => b.subarray(0, 4).toString('latin1') === 'Rar!' };

export async function check(url, tries = 3) {
  const ext = url.split(/[?#]/)[0].split('.').pop().toLowerCase();
  let last = '';
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Range: 'bytes=0-1023' }, signal: AbortSignal.timeout(45000) });
      const size = +(r.headers.get('content-range') || '').split('/')[1] || (r.status === 200 ? +r.headers.get('content-length') : 0) || null;
      let b = Buffer.alloc(0);
      if (r.body) { const rd = r.body.getReader(); const { value } = await rd.read(); if (value) b = Buffer.from(value); rd.cancel().catch(() => {}); }
      if ([404, 403, 410].includes(r.status)) return { ok: false, why: 'HTTP ' + r.status };
      if (r.status === 200 || r.status === 206) {
        if (!b.length) return { ok: false, why: 'empty file' };
        const ok = SIG[ext] ? SIG[ext](b) : !/^\s*<(!doctype|html)/i.test(b.toString('latin1', 0, 64));
        return ok ? { ok: true, size } : { ok: false, why: 'not a ' + ext.toUpperCase() };
      }
      last = 'HTTP ' + r.status;
    } catch (e) { last = String(e.cause?.code || e.name || e).slice(0, 60); }
    await sleep(2000 * i);
  }
  return { ok: false, why: 'unreachable: ' + last };
}
