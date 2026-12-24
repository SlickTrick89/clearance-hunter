// Item searches: matching, bad/ok/good/great ratings, and the private phone link. No page or storage access here.
(function (root) {
  'use strict';
  const norm = t => (t || '').toLowerCase().replace(/\u200b/g, '').replace(/[®™©]/g, '')
    .replace(/(\d+(?:\.\d+)?)[- ]?(?:volts?|v)\b/g, '$1v').replace(/(\d+(?:\.\d+)?)[- ]?(?:quarts?|qts?)\b\.?/g, '$1qt').replace(/(\d+(?:\.\d+)?)[- ]?(?:gallons?|gal)\b\.?/g, '$1gal')
    .replace(/(\d+(?:\.\d+)?)(?:[- ]?(?:inch(?:es)?|in)\b\.?|\s?(?:"|”|''))/g, '$1in').replace(/(\d+(?:\.\d+)?)[- ]?(?:foot|feet|ft)\b\.?/g, '$1ft')
    .replace(/[^a-z0-9./ -]/g, ' ').replace(/(^|\s)[./-]+|[./-]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
  const STOP = new Set('a an and the of for with in on to or w new best cheap deal deals sale price under good great any some'.split(' '));
  const stem = w => /\d/.test(w) ? w : w.replace(/(ch|sh|x|ss)es$/, '$1').replace(/([^s])s$/, '$1');
  const words = t => norm(t).split(/[ -]/).filter(w => w && !STOP.has(w)).map(stem);
  const UNIT = /^\d+(\.\d+)?(v|qt|gal|in|ft|ah|w|hp|hz|gb|tb|mm|cm|lb|lbs|oz|pc|pk|ct|k|p|a|mah|cfm|psi|rpm|btu|cu|yd|x\d+)$/;
  // Things like 3697-22, DZ201 or WH-1000XM5: the surest sign that two listings are the same product.
  const models = t => new Set(norm(t).split(' ').map(w => w.replace(/[^a-z0-9]/g, '')).filter(w => w.length >= 5 && (w.match(/\d/g) || []).length >= 3 && !UNIT.test(w) && !/^\d{1,2}in/.test(w) && !/^\d+(in|v|ah)?lbs?$/.test(w)));
  const nums = t => new Set(words(t).filter(w => UNIT.test(w)));
  const inter = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n; };
  const jac = (a, b) => a.size && b.size ? inter(a, b) / (a.size + b.size - inter(a, b)) : 0;
  const bare = t => /tool[- ]only|bare[- ]tool|console only|no battery/i.test(t);
  const pack = t => { const m = norm(t).match(/\b(\d+)[- ]?(?:pack|pk|count|ct)\b|\bpack of (\d+)/); return m ? +(m[1] || m[2]) : 1; };
  // Every meaningful word of one title appears in the other, so "PACKOUT kit" never passes for the plain kit.
  const FILL = new Set('model cordless black tool set product brushless lithium ion'.split(' '));
  const within = (a, b) => [[a, b], [b, a]].some(([s, l]) => [...s._w].every(w => l._w.has(w) || FILL.has(w)));
  function prep(o) { return Object.assign(o, { _w: new Set(words(o.t)), _m: models(o.t), _n: nums(o.t), _b: bare(o.t), _k: pack(o.t), _x: /bundle|\+/i.test(o.t) }); }
  function same(a, b) {
    if (a._b !== b._b || a._k !== b._k || a._x !== b._x || !!a.used !== !!b.used) return false;
    const j = jac(a._w, b._w);
    if (a._m.size && b._m.size) return inter(a._m, b._m) > 0 && j >= 0.3;
    if (j < 0.72 || !within(a, b)) return false;
    for (const n of a._n) if (!b._n.has(n) && b._n.size) return false; // 8qt vs 10qt
    return true;
  }

  const EXTRA = /\b(replacement|replaces|compatible with|filters?|hoses?|bags?|covers?|cases?|parts?|attachments?|adapters?|refills?|liners?|protection plan|warranty|manual|decals?|stickers?|mounts?|straps?|accessor(?:y|ies)|gaskets?|cords?|chargers?|holders?|parchment|cookbook|sleeves?|nozzles?|cleaning kit|floor brush)\b/i;
  const USED = /refurb|renewed|restored|pre-?owned|\bused\b|open[- ]box/i;
  // "Shop vac with hose and filter" is a shop vac; "shop vac filter" is not.
  const head = t => t.split(/,| - | with | w\/ ?| includ| for use /i)[0];
  // Stores and shoppers use different names for some things.
  const ALIAS = [[/\bshop[- ]?vacs?\b/i, 'wet dry vac'], [/\bfridge\b/i, 'refrigerator'], [/\btv\b/i, 'television'], [/\bweed ?whac?ker\b/i, 'string trimmer'], [/\bcouch\b/i, 'sofa']];
  function relevant(q, offers) {
    const alt = ALIAS.filter(([rx]) => rx.test(q)).map(([rx, to]) => q.replace(rx, to)), out = new Set();
    for (const v of [q, ...alt]) for (const o of matching(v, offers)) out.add(o);
    return [...out];
  }
  function matching(q, offers) {
    const want = [...new Set(words(q))]; if (!want.length) return [];
    const okUsed = USED.test(q), okExtra = EXTRA.test(q);
    const scored = offers.filter(o => (okUsed || !(o.used || USED.test(o.t))) && (okExtra || !(EXTRA.test(head(o.t)) || / for .*\b/i.test(head(o.t)) && /compatible|fits/i.test(o.t)))).map(o => {
      const w = [...o._w], flat = norm(o.t).replace(/[^a-z0-9]/g, '');
      const has = x => w.some(y => y === x || (x.length > 2 && y.startsWith(x))) || (x.length > 4 && flat.includes(x.replace(/[^a-z0-9]/g, '')));
      return { o, hit: want.filter(has).length / want.length, digits: want.filter(x => /\d/.test(x)).every(has) };
    });
    let keep = scored.filter(s => s.digits && s.hit >= (want.length <= 3 ? 1 : 0.75));
    if (keep.length < 3) keep = scored.filter(s => s.digits && s.hit >= (want.length <= 2 ? 1 : 0.6));
    const ps = keep.map(s => s.o.p).sort((a, b) => a - b), mid = ps[ps.length >> 1];
    return keep.map(s => s.o).filter(o => o.p >= mid * 0.15); // a $6 "air fryer" is an accessory with a vague name
  }

  const med = v => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const usd = v => '$' + (v % 1 ? v.toFixed(2) : v.toFixed(0));
  const chain = s => (s || '').toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]/g, '');
  const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00') - Date.parse(a + 'T00:00:00')) / 86400000);
  const keyOf = o => chain(o.seller) + '|' + [...o._w].sort().join(' ').slice(0, 120);

  /* How good is this price? Compared with what other sellers charge for the same product and what we have seen
     it sell for before. A store's own "was" price only counts when there is nothing better, and never earns "great". */
  function rate(o, all, hist, today) {
    const by = new Map();
    for (const x of all) if (x !== o && chain(x.seller) !== chain(o.seller) && same(o, x)) { const c = chain(x.seller); by.set(c, Math.min(by.get(c) ?? Infinity, x.p)); }
    const others = [...by.values()], past = (hist || []).filter(h => h[0] !== today), span = past.length ? days(past[0][0], today) : 0;
    const refs = [];
    // With two or more other sellers, the usual price is the middle of everyone's, this one included.
    if (others.length) { const thin = others.length < 2, m = thin ? others[0] : med([...others, o.p]); refs.push({ r: o.p / m, thin, why: r => vs(r, thin ? usd(m) + ' at 1 other seller' : 'the usual ' + usd(m) + ' (' + (others.length + 1) + ' sellers)') }); }
    if (past.length >= 4 && span >= 14) { const m = med(past.map(h => h[1])); refs.push({ r: o.p / m, why: r => vs(r, 'its usual ' + usd(m) + ' over the last ' + span + ' days') }); }
    if (refs.length) {
      const w = refs.sort((a, b) => b.r - a.r)[0], r = w.r; // the least flattering comparison decides
      let g = r <= 0.8 ? 'great' : r <= 0.92 ? 'good' : r <= 1.07 ? 'ok' : 'bad', why = w.why(r);
      if (g === 'great' && (w.thin || others.some(p => p < o.p * 0.97))) g = 'good'; // not great if someone has it cheaper
      if (r < 0.45) { g = 'ok'; why += '. Suspiciously low, so check it is the same item'; }
      return { g, r, why };
    }
    const off = o.o && o.o > o.p ? 1 - o.p / o.o : 0;
    if (off) return { g: off >= 0.4 ? 'good' : 'ok', r: off >= 0.4 ? 0.92 : 1, why: Math.round(off * 100) + '% off, going by the store’s own regular price' };
    return { g: null, r: 1.01, why: 'No other price to compare it with yet' };
  }
  function vs(r, ref) { const d = Math.round(Math.abs(1 - r) * 100); return d < 3 ? 'About the same as ' + ref : d + '% ' + (r < 1 ? 'under ' : 'over ') + ref; }

  // "Free delivery by Sat", "Ships Mon, Dec 28", "By 12/28", "tomorrow" -> a date
  function shipDate(text, today) {
    const s = (text || '').toLowerCase(), base = new Date(today + 'T12:00:00'), out = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const plus = n => { const d = new Date(base); d.setDate(d.getDate() + n); return out(d); };
    const year = (m, d) => { const x = new Date(base.getFullYear(), m, d, 12); if (x < base - 7 * 86400000) x.setFullYear(x.getFullYear() + 1); return out(x); };
    let m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})\b/);
    if (m) return year('janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[1]) / 3, +m[2]);
    if ((m = s.match(/\b(\d{1,2})\/(\d{1,2})\b/))) return year(+m[1] - 1, +m[2]);
    if (/same-day|\btoday\b/.test(s)) return plus(0);
    if (/next-day|tomorrow/.test(s)) return plus(1);
    if ((m = s.match(/\b(sun|mon|tue|wed|thu|fri|sat)/))) return plus(((['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[1]) - base.getDay() + 7) % 7) || 7);
    return null;
  }

  const RANK = { great: 3, good: 2, ok: 1, bad: 0 };
  const rank = o => o.g ? RANK[o.g] : 0.5;
  // Turns every offer found into the two lists shown to Patrick. seen = {key: [[date, price], ...]} is updated in place.
  function build(hunt, offers, seen, today) {
    const all = relevant(hunt.q, offers.map(prep)), uniq = [];
    // The same offer often comes back from the store itself and from Google; keep the store's own, which knows stock and dates.
    for (const o of all.sort((a, b) => (a.src === 'google') - (b.src === 'google'))) {
      const twin = uniq.find(x => chain(x.seller) === chain(o.seller) && Math.abs(x.p - o.p) < 0.02 && (same(x, o) || within(x, o) || jac(x._w, o._w) > 0.6));
      if (!twin) uniq.push(o); else { if (!twin.i) twin.i = o.i; if (twin.ship == null && o.ship) twin.ship = o.ship; }
    }
    for (const o of uniq) {
      const k = keyOf(o), h = seen[k] || (seen[k] = []), last = h[h.length - 1];
      Object.assign(o, rate(o, uniq, h, today));
      if (h.length && days(h[0][0], today) >= 7 && o.p < Math.min(...h.map(x => x[1])) - 0.005) o.low = true;
      if (last && last[0] === today) last[1] = Math.min(last[1], o.p); else h.push([today, o.p]);
      if (h.length > 60) h.splice(0, h.length - 60);
      if (o.ship != null) o.by = o.shipOn || shipDate(o.ship, today);
    }
    for (const k of Object.keys(seen)) if (days(seen[k][seen[k].length - 1][0], today) > 120) delete seen[k];
    const hits = o => hunt.max && o.p <= hunt.max ? 1 : 0;
    const order = (a, b) => hits(b) - hits(a) || rank(b) - rank(a) || a.r - b.r || a.p - b.p;
    const slim = o => ({ t: o.t.slice(0, 160), p: o.p, o: o.o && o.o > o.p ? o.o : null, s: o.seller, u: o.u, i: o.i || null, g: o.g, y: o.why, pl: o.here ? o.place : null, q: o.q || null, d: o.ship == null ? null : o.ship, by: o.by || null, gg: o.src === 'google' ? 1 : 0, lo: o.low ? 1 : 0 });
    const store = uniq.filter(o => o.here).sort(order), ship = uniq.filter(o => o.ship != null).sort(order), best = [...uniq].sort(order)[0];
    let v = { k: 'none', x: 'Nothing found that matches. Try fewer or different words.' };
    if (best) {
      const low = Math.min(...uniq.map(o => o.p)), at = o => usd(o.p) + ' at ' + o.seller;
      if (hunt.max && best.p <= hunt.max) v = { k: best.g === 'bad' ? 'wait' : 'buy', x: best.g === 'bad' ? 'Under your ' + usd(hunt.max) + ', but others sell it for less: ' + at(best) : 'Meets your ' + usd(hunt.max) + ' price: ' + at(best) };
      else if (hunt.max) v = { k: 'wait', x: 'Keep waiting. The lowest is ' + usd(low) + ', above your ' + usd(hunt.max) + '.' };
      else if (best.g === 'great') v = { k: 'buy', x: 'Great price now: ' + at(best) };
      else if (best.g === 'good') v = { k: 'buy', x: 'Good price now: ' + at(best) };
      else v = { k: 'wait', x: 'Nothing special right now, so I’d keep waiting. Prices start at ' + usd(low) + '.' };
    }
    return { v, store: store.slice(0, 12).map(slim), ship: ship.slice(0, 12).map(slim), n: uniq.length };
  }

  /* ---------- private phone link ----------
     The phone page is public, so searches travel encrypted. Both sides turn the same typed code into the key. */
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => ABC[b % 32]).join('').replace(/(.{4})(?=.)/g, '$1-');
  async function link(code) {
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, ''), te = new TextEncoder();
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('clearance-hunter-v1'), iterations: 200000 }, await crypto.subtle.importKey('raw', te.encode(c), 'PBKDF2', false, ['deriveBits']), 256));
    const key = await crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
    return {
      async seal(v) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(v)))), all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12); return b64(all); },
      async open(s) { const u = Uint8Array.from(atob(s.trim()), c => c.charCodeAt(0)); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12)))); },
    };
  }

  root.HuntLib = { build, relevant, prep, same, rate, shipDate, link, newCode, words, models };
})(typeof self !== 'undefined' ? self : globalThis);
