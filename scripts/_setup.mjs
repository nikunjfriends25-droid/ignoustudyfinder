// Imported first by every script:
//  1. chdir to the project root, so data/ and mirror/ paths work from any folder.
//  2. eGyanKosh serves an incomplete TLS chain (leaf only, no intermediate). Fetch the missing intermediate
//     via the leaf's own AIA "CA Issuers" URL, cache it in data/egyankosh_chain.pem and ADD it to Node's
//     trusted set. Verification stays fully on: the intermediate must still chain to a built-in root,
//     so fetching it over plain http is safe (a forged one would simply fail to verify).
import tls from 'node:tls';
import fs from 'node:fs';
import { X509Certificate } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const HOSTS = ['egyankosh.ac.in'];
const PEM = 'data/egyankosh_chain.pem';
const pem = der => '-----BEGIN CERTIFICATE-----\n' + der.toString('base64').match(/.{1,64}/g).join('\n') + '\n-----END CERTIFICATE-----\n';

// Read the server's leaf certificate only (handshake, no HTTP request, no trust decision made on it).
const leafOf = host => new Promise((res, rej) => {
  const s = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: false }, () => { const c = s.getPeerCertificate(); s.end(); res(new X509Certificate(c.raw)); });
  s.setTimeout(30000, () => s.destroy(new Error('timeout reading cert of ' + host)));
  s.on('error', rej);
});

async function intermediates(host) {
  let cert = await leafOf(host), out = '';
  if (fs.existsSync(PEM)) {
    const have = fs.readFileSync(PEM, 'utf8').match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || [];
    if (have.some(p => new X509Certificate(p).subject === cert.issuer)) return fs.readFileSync(PEM, 'utf8'); // cache still matches
  }
  for (let n = 0; n < 4 && cert.subject !== cert.issuer; n++) {
    const m = (cert.infoAccess || '').match(/CA Issuers - URI:(\S+)/);
    if (!m) break; // reached a cert whose issuer is (expected to be) a built-in root
    const buf = Buffer.from(await (await fetch(m[1], { signal: AbortSignal.timeout(30000) })).arrayBuffer());
    try { cert = new X509Certificate(buf); } catch { throw new Error(`Issuer at ${m[1]} is not a DER/PEM certificate (PKCS7?); convert it by hand`); }
    out += cert.toString().includes('BEGIN') ? cert.toString() : pem(buf);
  }
  if (!out) throw new Error('No intermediate found for ' + host);
  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync(PEM, out);
  console.log(`[tls] cached ${host} intermediate -> ${PEM}`);
  return out;
}

try {
  const extra = (await Promise.all(HOSTS.map(intermediates))).join('');
  tls.setDefaultCACertificates([...tls.getCACertificates('default'), extra]); // Node >= 22.19 / 24.5
} catch (e) {
  if (fs.existsSync(PEM)) tls.setDefaultCACertificates([...tls.getCACertificates('default'), fs.readFileSync(PEM, 'utf8')]); // site unreachable right now: use the cached intermediate
  else console.warn('[tls] could not prepare eGyanKosh chain:', e.message, '- eGyanKosh requests will fail; IGNOU ones are unaffected.');
}
