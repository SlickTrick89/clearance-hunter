// Draws a saved item search. Shared by the dashboard and the phone page, so both look and read the same.
(function (root) {
  'use strict';
  const css = `
.hs{background:var(--card,var(--panel));border:1px solid var(--line);border-radius:14px;padding:13px;display:grid;gap:8px;align-content:start}
.hs h3{margin:0;font-size:17px;line-height:1.25;overflow-wrap:anywhere}
.hs h4{margin:8px 0 0;font-size:14px}
.hs .dim{font-size:13px;color:var(--muted)}
.hs .verdict{font-size:15px;font-weight:650;padding:9px 11px;border-radius:10px;background:var(--bg);border-left:4px solid var(--muted)}
.hs .verdict.buy{border-left-color:var(--ok)}
.hs .offer{display:grid;grid-template-columns:56px minmax(0,1fr);gap:10px;padding-top:9px;border-top:1px solid var(--line)}
.hs .offer img,.hs .offer .noimg{width:56px;height:56px;border-radius:8px;background:#fff;object-fit:contain}
.hs .offer .noimg{background:var(--bg)}
.hs .offer a{color:inherit;font-weight:600;font-size:14px;line-height:1.3;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.hs .line{display:flex;flex-wrap:wrap;align-items:center;gap:3px 8px;margin-top:3px;font-size:14px}
.hs .line b{font-size:19px;font-variant-numeric:tabular-nums}
.hs .line s{font-size:13px;color:var(--muted)}
.hs .g{font-size:12px;font-weight:750;padding:2px 9px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
.hs .g.great{background:#1d7a3b;border-color:#1d7a3b;color:#fff}
.hs .g.good{border-color:var(--ok);color:var(--ok)}
.hs .g.ok{border-color:var(--muted);color:var(--ink)}
.hs .g.bad{border-color:light-dark(#b3261e,#ff9a8f);color:light-dark(#b3261e,#ff9a8f)}
.hs .foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.hs button,.hs .foot a{font:inherit;font-size:14px;font-weight:600;min-height:40px;padding:0 13px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer;display:inline-flex;align-items:center;text-decoration:none}`;
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const money = v => '$' + Number(v).toFixed(2);
  const safe = u => typeof u === 'string' && /^https:\/\//.test(u) ? u : null;
  const a = (text, url) => { const n = mk('a', '', text); n.href = url; n.target = '_blank'; n.rel = 'noopener noreferrer'; return n; };
  const btn = (text, fn) => { const b = mk('button', '', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const day = s => new Date(s + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const LABEL = { great: 'Great', good: 'Good', ok: 'OK', bad: 'Bad' };

  function delivery(o) {
    const d = o.d || '', cost = /free/i.test(d) ? 'free' : (d.match(/\$\d+(?:\.\d\d)?\+?/) || [])[0], tail = (d.match(/, (or .*)$/) || [])[1];
    const when = o.by ? (/as soon as/i.test(d) ? 'As soon as ' : 'Arrives by ') + day(o.by) : 'Delivery date not given';
    return [when, cost && (cost === 'free' ? 'free delivery' : /\+$/.test(cost) ? 'free over ' + cost.slice(0, -1) : cost + ' delivery'), tail].filter(Boolean).join(', ');
  }
  function offer(o, kind) {
    const row = mk('div', 'offer'), b = mk('div'), line = mk('div', 'line');
    let pic = mk('div', 'noimg');
    if (safe(o.i) || /^data:image\/jpeg;base64,/.test(o.i || '')) { pic = mk('img'); pic.alt = ''; pic.loading = 'lazy'; pic.referrerPolicy = 'no-referrer'; pic.onerror = () => pic.replaceWith(mk('div', 'noimg')); pic.src = o.i; }
    line.append(mk('b', '', money(o.p)));
    if (o.o) line.append(mk('s', '', money(o.o)));
    line.append(mk('span', 'g ' + (o.g || ''), LABEL[o.g] || 'Not rated'));
    if (o.lo) line.append(mk('span', 'g good', 'Lowest seen'));
    b.append(safe(o.u) ? a(o.t, o.u) : mk('div', '', o.t), line);
    // Google only says a store is nearby, not that the item is on the shelf.
    const stock = o.q ? ', ' + o.q + ' in stock' : o.gg ? ', check stock before you go' : '';
    b.append(mk('div', 'dim', o.s + ' · ' + (kind === 'store' ? (o.pl || 'nearby') + stock : delivery(o))), mk('div', 'dim', o.y));
    row.append(pic, b); return row;
  }
  // act: {check(id), del(id)}; open: Set of "id:kind" lists shown in full
  function card(h, act, open, redraw) {
    const c = mk('article', 'hs'), r = h.res, busy = h.state !== 'done';
    c.append(mk('h3', '', h.q + (h.max ? ' (up to $' + h.max + ')' : '')));
    if (h.pending) c.append(mk('div', 'dim', h.pending));
    else if (busy) c.append(mk('div', 'dim', h.state === 'running' ? (h.note || 'Checking') + '…' : 'Waiting its turn on your computer'));
    else if (h.note) c.append(mk('div', 'dim', h.note));
    if (r) {
      c.append(mk('div', 'verdict ' + r.v.k, r.v.x));
      for (const [kind, name] of [['store', 'In store'], ['ship', 'Delivery']]) {
        const list = r[kind]; c.append(mk('h4', '', name));
        if (!list.length) { c.append(mk('div', 'dim', kind === 'store' ? 'Nothing found at stores near you.' : 'Nothing found that ships.')); continue; }
        const k = h.id + ':' + kind, all = open.has(k);
        c.append(...list.slice(0, all ? 99 : 3).map(o => offer(o, kind)));
        if (list.length > 3) { const w = mk('div', 'foot'); w.append(btn(all ? 'Show fewer' : 'Show all ' + list.length, () => { if (all) open.delete(k); else open.add(k); redraw(); })); c.append(w); }
      }
      if (h.at) c.append(mk('div', 'dim', 'Checked ' + new Date(h.at).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + (h.bad && h.bad.length ? '. Could not read: ' + h.bad.join(', ') : '')));
    }
    const f = mk('div', 'foot');
    f.append(a('Look on Amazon', 'https://www.amazon.com/s?k=' + encodeURIComponent(h.q)));
    if (!busy && !h.pending) f.append(btn('Check now', () => act.check(h.id)));
    f.append(btn('Remove', () => act.del(h.id)));
    c.append(f); return c;
  }
  function style() { const s = mk('style'); s.textContent = css; document.head.append(s); }
  root.HuntView = { card, style };
})(typeof self !== 'undefined' ? self : globalThis);
