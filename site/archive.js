// Says so when an IGNOU server is down, and points to the "Wayback copy" links. The Download button is always IGNOU's own link.
// One request per IGNOU server (the start of a file listed on this page) tells whether it answers at all.
(() => {
  const NAMES = { 'egyankosh.ac.in': 'eGyanKosh', 'webservices.ignou.ac.in': "IGNOU's question-paper server", 'www.ignou.ac.in': "IGNOU's website" };
  const hosts = new Map();
  document.querySelectorAll('a.dl').forEach(a => { const u = new URL(a.href); if (NAMES[u.host]) hosts.set(u.host, [...(hosts.get(u.host) || []), a]); });
  hosts.forEach(async (links, host) => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
    try { // resolves once the server starts to answer; the rest of the file is not downloaded
      await fetch((links.find(a => a.closest('tr.ok')) || links[0]).href, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal });
      clearTimeout(t); c.abort(); return;
    } catch { if (!navigator.onLine) return; }
    const n = links.some(a => a.closest('tr').querySelector('a.arc'));
    const p = document.createElement('p'); p.className = 'note down'; p.setAttribute('role', 'status');
    p.textContent = `${NAMES[host]} is not answering right now. ` + (n ? 'Use the "Wayback copy" link next to a file, where there is one.' : 'There is no saved copy of these files yet. Please try again later.');
    links[0].closest('table').before(p);
  });
})();
