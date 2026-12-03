// Guided tour: highlights one part of the page at a time with a short explanation. Started by the "Tour" button (or by
// a tour link from another page's tour, ?tour=1). Stores nothing. Steps: window.TOUR = [{ sel, title, text, go?, goLabel? }];
// steps whose element is missing or hidden are skipped, so the tour adapts to what is on screen.
(() => {
  const btn = document.getElementById('tour-btn');
  if (!btn) return;
  const ALL = window.TOUR || [];
  btn.hidden = !ALL.length;
  const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let S = [], i = 0, shade, card, cur, last, t;
  const lift = el => { cur?.classList.remove('tour-on'); cur = el; el.classList.add('tour-on'); };
  function position() {
    if (!cur || !card) return;
    const r = cur.getBoundingClientRect(), gap = 14, cw = Math.min(380, innerWidth - 24);
    card.style.width = cw + 'px';
    const h = card.offsetHeight, roomBelow = innerHeight - r.bottom, roomAbove = r.top;
    // below if it fits, else above, else pinned to the bottom of the screen; never on top of the highlight
    const top = roomBelow >= h + gap ? r.bottom + gap : roomAbove >= h + gap ? r.top - h - gap : innerHeight - h - 12;
    card.style.top = Math.max(12, top) + 'px';
    card.style.left = Math.max(12, Math.min(r.left + r.width / 2 - cw / 2, innerWidth - cw - 12)) + 'px';
  }
  function place() {
    const s = S[i], el = document.querySelector(s.sel);
    lift(el);
    el.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.6 ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    card.innerHTML = `<p class="tour-n">Step ${i + 1} of ${S.length}</p><h2 id="tour-h">${esc(s.title)}</h2><p>${esc(s.text)}</p>
<div class="tour-b"><button type="button" data-a="end" class="t-skip">Close</button><span></span>${i ? '<button type="button" data-a="back">Back</button>' : ''}${s.go ? `<a class="t-go" href="${esc(s.go)}">${esc(s.goLabel || 'Open')}</a>` : ''}<button type="button" data-a="next" class="t-next">${i === S.length - 1 ? 'Done' : 'Next'}</button></div>`;
    clearTimeout(t); position(); t = setTimeout(() => { position(); card.querySelector('.t-next').focus({ preventScroll: true }); }, 450);
  }
  function start() {
    S = ALL.filter(s => visible(document.querySelector(s.sel))); if (!S.length) return;
    last = document.activeElement; i = 0;
    shade = document.createElement('div'); shade.className = 'tour-shade';
    card = document.createElement('div'); card.className = 'tour-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'tour-h');
    document.body.append(shade, card);
    card.addEventListener('click', e => { const a = e.target.closest('button')?.dataset.a; if (a === 'next') go(1); else if (a === 'back') go(-1); else if (a === 'end') end(); });
    shade.addEventListener('click', end);
    document.addEventListener('keydown', key); addEventListener('resize', position); addEventListener('scroll', position, { passive: true });
    place();
  }
  const go = d => { i += d; if (i >= S.length || i < 0) return end(); place(); };
  function end() { cur?.classList.remove('tour-on'); cur = null; shade?.remove(); card?.remove(); document.removeEventListener('keydown', key); removeEventListener('resize', position); removeEventListener('scroll', position); last?.focus?.(); }
  function key(e) { if (e.key === 'Escape') end(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); }
  btn.addEventListener('click', start);
  if (new URLSearchParams(location.search).get('tour') === '1') addEventListener('load', () => setTimeout(start, 300)); // continued from another page's tour
})();
