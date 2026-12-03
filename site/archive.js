// When IGNOU's server is down, point the Download buttons at the Wayback Machine's copies.
// Every row that has a copy already carries an "Archived copy" link, so nothing here is needed for the site to work.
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
    let n = 0;
    links.forEach(a => {
      const arc = a.closest('tr').querySelector('a.arc'); if (!arc) return; n++;
      [a.href, arc.href] = [arc.href, a.href]; arc.textContent = 'Original link'; arc.title = "Opens the file on IGNOU's own server, when it is back";
      [...a.childNodes].find(c => c.nodeType === 3).data = 'Saved copy';
    });
    const p = document.createElement('p'); p.className = 'note down'; p.setAttribute('role', 'status');
    p.textContent = `${NAMES[host]} is not answering right now. ` + (n ? `"Saved copy" buttons open the copy kept by the Wayback Machine. Files with a plain Download button have no saved copy, so try those later.` : 'There is no saved copy of these files yet. Please try again later.');
    links[0].closest('table').before(p);
  });
})();
