// Cards and small charts of the housing prices: one building, one neighbourhood, the whole city.
// Money comes in million tugrik. Every text goes in with textContent. Measured is solid, estimated is hatched and carries "≈".
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const asc = (a, b) => a - b;
const clean = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const whole = (v) => Math.round(v).toLocaleString('en-US');
const many = (n, one, more = `${one}s`) => `${whole(n)} ${n === 1 ? one : more}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DASH = '–';
const LEAST = 5;                                // fewer ads say nothing about a neighbourhood
const OFF = { sale: 0.12, rent: 0.16 };         // half of all tested ads lay within this of the estimate
const MONEY = {                                 // the budget: what the chips and the slider offer
  sale: { chips: [150, 200, 300], min: 50, max: 600, step: 10, now: 200 },
  rent: { chips: [1, 1.5, 2.5], min: 0.5, max: 6, step: 0.1, now: 1.5 },
};
const ROOM = 40;                                // m², a small flat for two
let serial = 0;

function quantile(sorted, t) {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * t, a = Math.floor(i);
  return sorted[a] + ((sorted[a + 1] ?? sorted[a]) - sorted[a]) * (i - a);
}
function short(v, exact) {
  if (num(v) === null) return DASH;
  if (v >= 1000) return `${(v / 1000).toFixed(v < 10000 ? 1 : 0)}B`;
  if (v >= 9.995) return `${exact && v < 100 ? v.toFixed(1) : Math.round(v)}M`;
  if (v >= 0.9995) return `${v.toFixed(exact ? 2 : 1)}M`;
  return `${v * 1000 < 10 ? Number((v * 1000).toFixed(1)) : Math.round(v * 1000)}K`;
}
const sum = (v) => (v < 1 ? `${Math.round(v * 1000)}K` : `${Number(v.toFixed(1))}M`);   // a budget: 150M, 1.5M, 800K
const priced = (b) => b && num(b.m) !== null && b.m > 0 && b.cls !== 0;
const tag = (b) => (b.cls === 2 ? `≈${short(b.m)}` : short(b.m));
const per = (kind) => (kind === 'rent' ? 'a m² a month' : 'a m²');
const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const height = (f) => (num(f) && f > 0 ? (f < 6 ? 1 : f < 10 ? 2 : f < 15 ? 3 : 4) : 0);
const HEIGHTS = ['', '1 to 5 floors', '6 to 9 floors', '10 to 14 floors', '15 floors and more'];
function monthOf(m) {                           // '2026-08', or months since January 2026
  const s = /^(\d{4})-(\d\d)/.exec(typeof m === 'string' ? m : '');
  if (s) return `${MONTHS[s[2] - 1] || ''} ${s[1]}`.trim();
  return num(m) && m > 0 ? `${MONTHS[m % 12]} ${2026 + Math.floor(m / 12)}` : DASH;
}
function metres(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return Infinity;
  return Math.hypot((a[0] - b[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110574);
}

function el(tagName, cls, text) {
  const e = document.createElement(tagName);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function sv(tagName, attrs, text) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tagName);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  return e;
}
function press(cls, text, fn) { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }
function part(name, extra) {
  const s = el('section', 'hc-part'), h = el('div', 'hc-h');
  h.append(el('h3', '', name));
  if (extra) h.append(el('span', '', extra));
  s.append(h);
  return s;
}
const picture = (W, H, label, more) => sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'hc-svg', role: 'img', 'aria-label': label, ...more });
function fit(draw) {                            // draws again when the width changes, so letters keep their size
  const host = el('div', 'hc-fit');
  let last = 0;
  new ResizeObserver(() => { const w = Math.floor(host.clientWidth); if (w > 60 && w !== last) { last = w; host.replaceChildren(draw(w)); } }).observe(host);
  return host;
}
function frame(ctx, cls) {
  const box = el('div', `hc ${cls}`), hex = /^#[0-9a-f]{6}$/i.test(ctx.palette?.accent || '') ? ctx.palette.accent : null;
  if (hex) {                                    // letters on the accent colour: the one of the two that reads better
    const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    box.style.setProperty('--hc-ink', 1.05 / (light + 0.05) >= (light + 0.05) / 0.059 ? '#ffffff' : '#170d22');
  }
  return box;
}

// ---------- reading what comes in
const hoodsOf = (ctx) => (Array.isArray(ctx.homes?.hoods) ? ctx.homes.hoods : []);
const hoodOf = (ctx, id) => (id && typeof id === 'object' ? id : ctx.homes?.byId?.get?.(String(id)) || hoodsOf(ctx).find((h) => String(h.id) === String(id)) || null);
const nameOf = (ctx, h) => (h ? clean(ctx.name?.(h)) || clean(ctx.lang === 'en' ? h.latin || h.name : h.name || h.latin) || String(h.id) : '');
function called(b, bare) {
  const nr = clean(b.nr), name = clean(b.name);
  if (nr && nr !== '0') return /^\d/.test(nr) || nr.length < 6 ? `Building ${nr}` : nr;
  return name || (bare ? 'Building' : 'No number');
}
const listOf = (ctx, id) => { try { const l = ctx.buildings?.(id); return Array.isArray(l) ? l.filter(priced) : []; } catch { return []; } };
async function adsOf(ctx, hood) {               // single ads of the chosen kind, null when they cannot be read
  let raw = null;
  try { raw = await ctx.ads?.(hood.id); } catch { raw = null; }
  if (!Array.isArray(raw) || (!raw.length && num(hood[ctx.kind]?.n))) return null;   // ads are known, but the file did not come
  return raw.map((a) => (Array.isArray(a) ? { kind: a[0] ? 'rent' : 'sale', rooms: a[2], size: a[3], price: a[4], m: a[5], live: !!a[6] } : a))
    .filter((a) => a && a.kind === ctx.kind && num(a.price) !== null);
}
function visit(ctx, b) { if (Array.isArray(b.c)) ctx.fly?.(b.c); ctx.openBuilding?.(b); }

// ---------- shared pieces
function row(o) {                               // name, bar, value: a button when it leads somewhere
  const r = o.go ? press('hc-row', '', o.go) : el('div', 'hc-row'), words = el('span', 'hc-words'), v = el('span', 'hc-v');
  if (o.here) r.classList.add('here');
  words.append(el('b', '', o.name));
  if (o.sub) words.append(el('small', '', o.sub));
  v.append(el('b', '', o.value));
  if (o.more) v.append(el('small', '', o.more));
  r.append(words);
  if (num(o.share) !== null) {
    const t = el('span', 'hc-track'), i = el('i');
    i.style.width = `${clamp(o.share * 100, 1.5, 100)}%`;
    t.append(i); r.append(t);
  } else r.classList.add('plain');
  r.append(v);
  return r;
}
function ring(live, n, words) {                 // a thin ring with the share in words beside it
  const s = el('div', 'hc-live'), share = n ? clamp(live / n, 0, 1) : null, C = 2 * Math.PI * 21;
  const g = picture(52, 52, share === null ? 'Share still online is not known' : `${Math.round(share * 100)} percent still online`);
  g.append(sv('circle', { cx: 26, cy: 26, r: 21, class: 'base' }));
  if (share) g.append(sv('circle', { cx: 26, cy: 26, r: 21, class: 'arc', 'stroke-dasharray': `${share * C} ${C}`, transform: 'rotate(-90 26 26)' }));
  const t = el('span', 'hc-words');
  t.append(el('b', '', share === null ? DASH : `${Math.round(share * 100)}% still online`), el('small', '', share === null ? 'Not known here' : words));
  s.append(g, t);
  return s;
}
const budgets = {};                             // stays as the person left it while panels come and go
function money(ctx, answer) {                   // chips and slider; answer(budget) fills what stands above them
  const M = MONEY[ctx.kind] || MONEY.sale, box = el('div', 'hc-money'), chips = el('div', 'hc-chips');
  const range = Object.assign(el('input', 'hc-range'), { type: 'range', min: M.min, max: M.max, step: M.step });
  range.setAttribute('aria-label', ctx.kind === 'rent' ? 'Rent a month' : 'Budget');
  const set = (v, byHand) => {
    v = clamp(Math.round(v / M.step) * M.step, M.min, M.max);
    budgets[ctx.kind] = v; range.value = v;
    range.style.setProperty('--p', (v - M.min) / (M.max - M.min));
    range.setAttribute('aria-valuetext', `${sum(v)} tugrik${ctx.kind === 'rent' ? ' a month' : ''}`);
    for (const c of chips.children) c.setAttribute('aria-pressed', String(Math.abs(Number(c.dataset.v) - v) < M.step / 2));
    answer(v, byHand);
  };
  for (const v of M.chips) { const c = press('hc-chip', `${sum(v)} ₮`, () => set(v, true)); c.dataset.v = v; chips.append(c); }
  range.oninput = () => set(Number(range.value), true);
  box.append(range, chips);
  return { box, set, start: () => set(budgets[ctx.kind] ?? M.now), M };
}
function answers() {                            // one large answer with a line below, read aloud when it changes
  const box = el('div', 'hc-answer'), top = el('p', 'hc-ask'), big = el('strong'), line = el('p', 'hc-line');
  box.setAttribute('aria-live', 'polite');
  box.append(top, big, line);
  return { box, say(a, b, c) { top.textContent = a; big.textContent = b; line.textContent = c; } };
}
function key(list) {
  const seen = [list.some((b) => b.cls === 1), list.some((b) => b.cls === 2)], k = el('p', 'hc-key');
  if (seen[0]) k.append(el('span', 'solid', 'measured from ads'));
  if (seen[1]) k.append(el('span', 'hatch', '≈ estimated'));
  return k;
}

// ---------- 1. one building
export function buildingCard(ctx, b) {
  const box = frame(ctx, 'hc-building'), kind = ctx.kind === 'rent' ? 'rent' : 'sale', hood = hoodOf(ctx, b.hood), s = hood?.[kind], own = priced(b), sure = own && b.cls === 1;
  const place = nameOf(ctx, hood), n = num(b.n) || 0, other = b.other || {}, list = hood ? listOf(ctx, hood.id) : [];

  const title = el('h2', 'hc-title', called(b, true));
  if (place) { title.append(' · '); title.append(press('hc-link', place, () => ctx.open?.(hood.id))); }
  box.append(title);

  const hero = el('div', 'hc-hero'), big = el('strong');
  if (own) big.append(sure ? short(b.m, true) : `≈${short(b.m)}`, el('small', '', ' ₮')); else big.textContent = DASH;
  hero.append(big, el('span', 'hc-unit', per(kind)));
  box.append(hero);
  const cls = el('p', 'hc-class');
  if (sure) cls.append(el('span', 'hc-pill solid', `Measured from ${many(n, 'ad')}`), n < LEAST ? el('span', 'hc-quiet', 'few ads') : '');
  else if (own) {
    const e = 1 + OFF[kind];
    cls.append(el('span', 'hc-pill', '≈ Estimate'), el('span', 'hc-quiet', `from the neighbourhood, likely ${short(b.m / e)} to ${short(b.m * e)}`));
  } else cls.append(el('span', 'hc-pill', b.res ? 'No price yet' : 'Not known as homes'), el('span', 'hc-quiet', num(s?.m) !== null ? `${place}: ${short(s.m, true)} ₮ ${per(kind)}` : 'Too few ads around it'));
  box.append(cls);
  if (sure && num(s?.m)) {
    const d = (b.m / s.m - 1) * 100;
    if (Math.abs(d) >= 10) { const p = el('p', 'hc-delta'); p.append(el('b', '', `${Math.round(Math.abs(d))}% ${d > 0 ? 'dearer' : 'cheaper'}`), ` than ${place}, ${short(s.m, true)}`); box.append(p); }
  }

  const facts = el('dl', 'hc-facts');
  const fact = (label, value) => { const d = el('div'), dd = el('dd', value && value !== DASH ? '' : 'none', value || DASH); d.append(el('dt', '', label), dd); facts.append(d); };
  const sale = kind === 'sale' ? b : other, rent = kind === 'sale' ? other : b, both = priced(sale) && priced(rent), guess = both && (sale.cls === 2 || rent.cls === 2);
  fact(kind === 'rent' ? 'Typical rent' : 'Typical flat', sure && num(b.price) ? short(b.price) : '');
  fact('Size', sure && num(b.size) ? `${Math.round(b.size)} m²` : '');
  if (priced(other) && other.cls === 1 && num(other.price)) fact(kind === 'sale' ? 'Rent a month' : 'Price to buy', short(other.price));
  else fact(kind === 'sale' ? 'Rent a m²' : 'To buy a m²', priced(other) ? tag(other) : '');
  fact('Yield', both ? `${guess ? '≈' : ''}${((rent.m * 1200) / sale.m).toFixed(guess ? 0 : 1)}%` : '');
  fact('Floors', num(b.floors) ? String(b.floors) : '');
  fact('Built', num(b.year) ? String(b.year) : '');
  fact('Last ad', monthOf(b.month));
  fact('Ads here', sure ? whole(n) : n ? '1 or 2' : '');
  box.append(facts);

  if (own && list.length > 2) {
    const up = 1 + list.filter((x) => x.m > b.m && x.i !== b.i).length, down = 1 + list.filter((x) => x.m < b.m && x.i !== b.i).length, high = up <= down, r = high ? up : down;
    const where = `${sure ? '' : 'about '}${r === 1 ? '' : `${nth(r)} `}${high ? 'dearest' : 'cheapest'} of ${whole(list.length)}`;
    const p = part('In its neighbourhood', where);
    p.append(fit((W) => strip(W, b, list, num(s?.m), where)), key(list));
    box.append(p);
  }

  const near = (hood ? listOf(ctx, hood.id) : []).filter((x) => x.i !== b.i).map((x) => [x, metres(b.c, x.c)]).filter((x) => x[1] < 900), h = height(b.floors);
  const alike = h ? near.filter((x) => height(x[0].floors) === h) : [], real = near.filter((x) => x[0].cls === 1);
  const show = (rows, name, extra) => {
    const p = part(name, extra), ul = el('div', 'hc-list');
    for (const [x, d] of rows) ul.append(row({ name: called(x), sub: [num(x.floors) ? many(x.floors, 'floor') : '', `${Math.max(10, Math.round(d / 10) * 10)} m away`].filter(Boolean).join(' · '), value: tag(x), more: x.cls === 1 ? many(num(x.n) || 3, 'ad') : 'estimate', go: () => visit(ctx, x) }));
    p.append(ul); box.append(p);
  };
  const nearest = (l, k) => l.sort((x, y) => x[1] - y[1]).slice(0, k);
  if (alike.length) show(nearest(alike, 4), 'Neighbours as tall', HEIGHTS[h]);
  if (!sure && real.length) show(nearest(real, 3), 'Nearest measured buildings', per(kind));
  box.append(el('p', 'hc-foot', own && !sure ? `Asking prices, not sales. In a test half of all ads lay within ${Math.round(OFF[kind] * 100)}% of such an estimate.` : 'Asking prices from ads, not sale prices.'));
  return box;
}
// every building of the neighbourhood as a dot from cheap to dear, this one large
function strip(W, b, list, mid, where) {
  const all = list.some((x) => x.i === b.i) ? list : [...list, b], v = all.map((x) => x.m), lo = Math.min(...v, (mid ?? v[0]) * 0.85), hi = Math.max(...v, (mid ?? v[0]) * 1.15), step = 8, base = 82;
  const x = (m) => 8 + ((m - lo) / (hi - lo || 1)) * (W - 16), piles = new Map();
  for (const o of all.slice().sort((p, q) => p.cls - q.cls)) { const k = Math.round(x(o.m) / step); if (!piles.has(k)) piles.set(k, []); piles.get(k).push(o); }
  const most = Math.max(...[...piles.values()].map((p) => p.length)), up = Math.min(step, 50 / most);
  const g = picture(W, 118, `${where}. The buildings go from ${short(Math.min(...v), true)} to ${short(Math.max(...v), true)}${mid ? `, median ${short(mid, true)}` : ''}`);
  if (mid) g.append(sv('line', { x1: x(mid), x2: x(mid), y1: 22, y2: base + 6, class: 'mid' }));
  g.append(sv('line', { x1: 0, x2: W, y1: base + 5.5, y2: base + 5.5, class: 'axis' }));
  let me = null;
  for (const [k, pile] of piles) pile.forEach((o, i) => {
    const at = [clamp(k * step, 4, W - 4), base - i * up];
    if (o.i === b.i) { me = at; return; }
    g.append(sv('circle', { cx: at[0], cy: at[1], r: 3, class: o.cls === 1 ? 'dot sure' : 'dot' }));
  });
  if (me) {
    const tx = clamp(me[0], 34, W - 34);
    g.append(sv('line', { x1: me[0], x2: me[0], y1: 18, y2: me[1], class: 'pin' }), sv('circle', { cx: me[0], cy: me[1], r: 6.5, class: b.cls === 1 ? 'me' : 'me open' }), sv('text', { x: tx, y: 12, 'text-anchor': 'middle', class: 'v strong' }, tag(b)));
  }
  const y = base + 24, m = mid ? x(mid) : null, words = mid ? `median ${short(mid)}` : '', half = words.length * 3.4 + 4;
  if (mid) g.append(sv('text', { x: clamp(m, half, W - half), y, 'text-anchor': 'middle', class: 't' }, words));
  if (!mid || m - half > 40) g.append(sv('text', { x: 0, y, class: 't' }, short(lo)));
  if (!mid || m + half < W - 40) g.append(sv('text', { x: W, y, 'text-anchor': 'end', class: 't' }, short(hi)));
  return g;
}

// ---------- 2. one neighbourhood
export function hoodExtras(ctx, hood) {
  const box = frame(ctx, 'hc-hood'), kind = ctx.kind === 'rent' ? 'rent' : 'sale', h = hoodOf(ctx, hood) || hood, s = h?.[kind], m = num(s?.m), city = num(ctx.homes?.city?.[kind]?.m);
  let ads;                                      // undefined while loading, null when not reachable

  let again = () => {};
  if (m) {
    const p = part('What do I get?', kind === 'rent' ? 'for a rent a month' : 'for a budget'), a = answers();
    const pay = money(ctx, (B) => {
      const size = B / m, lo = B * 0.9, hi = B * 1.1, near = (ads || []).filter((x) => x.price >= lo && x.price <= hi), count = {};
      for (const x of near) { const r = clamp(Math.round(Number(x.rooms) || 0), 0, 4); if (r) count[r] = (count[r] || 0) + 1; }
      const top = Object.keys(count).sort((x, y) => count[y] - count[x])[0], rooms = top && count[top] >= 3 ? (top === '4' ? '4 or more rooms' : many(Number(top), 'room')) : '';
      const some = `${many(near.length, 'ad')} from ${sum(Number(lo.toPrecision(3)))} to ${sum(Number(hi.toPrecision(3)))}`;
      const line = ads === undefined ? 'Looking at the ads' : ads === null ? 'The single ads are not reachable right now' : near.length < LEAST ? `Rarely offered here: ${near.length ? some : 'no ad near this sum'}` : [rooms && `mostly ${rooms}`, some].filter(Boolean).join(' · ');
      a.say(`${sum(B)} ₮${kind === 'rent' ? ' a month' : ''} is`, `about ${Math.round(size)} m²`, line + (city ? `\nIn the city: ${Math.round(B / city)} m²` : ''));
    });
    p.append(a.box, pay.box); box.append(p);
    again = pay.start; again();
  }

  const list = listOf(ctx, h.id).sort((a, b) => b.m - a.m);
  if (list.length) box.append(ladder(ctx, list, m, kind));

  const spread = part('Spread of the ads', per(kind)), hold = el('div');
  hold.append(el('div', 'hc-wait')); spread.append(hold); box.append(spread);

  const n = num(s?.n), live = num(s?.live) ?? (num(h.live) !== null && n ? h.live * n : null);
  box.append(live !== null && n ? ring(live, n, `${whole(live)} of ${many(n, 'ad')} since ${monthOf(ctx.homes?.from)}`) : ring(0, 0, ''));

  const next = beside(ctx, h).filter((x) => num(x[kind]?.m) !== null && (num(x[kind].n) || 0) >= LEAST).sort((x, y) => y[kind].m - x[kind].m);
  if (m && next.length) {
    const up = next.filter((x) => x[kind].m >= m).slice(0, 3), down = next.filter((x) => x[kind].m < m).slice(-3), p = part('Next to it', per(kind)), ul = el('div', 'hc-list');
    const top = Math.max(m, ...next.map((x) => x[kind].m));
    const line = (x) => { const d = Math.round((x[kind].m / m - 1) * 100); return row({ name: nameOf(ctx, x), sub: Math.abs(d) < 1 ? 'the same' : `${Math.abs(d)}% ${d > 0 ? 'dearer' : 'cheaper'}`, share: x[kind].m / top, value: short(x[kind].m, true), go: () => { if (Array.isArray(x.c)) ctx.fly?.(x.c); ctx.open?.(x.id); } }); };
    ul.append(...up.map(line), row({ name: nameOf(ctx, h), sub: 'this one', share: m / top, value: short(m, true), here: true }), ...down.map(line));
    p.append(ul); box.append(p);
  }

  adsOf(ctx, h).then((rows) => {
    ads = rows; again();
    const v = (rows || []).map((a) => num(a.m)).filter((x) => x !== null && x > 0).sort(asc);
    if (v.length >= 8) { const b = bins(v); hold.replaceChildren(fit((W) => histogram(W, b, v, kind))); if (b.left) spread.querySelector('.hc-h > span').textContent = `${per(kind)} · ${many(b.left, 'ad')} further out`; }
    else if (!rows && Array.isArray(h.hist) && h.hist.length > 2 && kind === 'sale') hold.replaceChildren(fit((W) => histogram(W, { list: h.hist.map((x) => x.slice(0, 2)), step: h.hist[1][0] - h.hist[0][0], left: 0 }, null, kind, s)));
    else hold.replaceChildren(el('p', 'hc-quiet', rows ? `${v.length ? many(v.length, 'ad') : 'No ads'}: too few for a picture` : 'The single ads are not reachable right now'));
  });
  return box;
}
function beside(ctx, h) {                       // the list from the file, or whatever lies within 150 m of its box
  if (Array.isArray(h.near)) return h.near.map((id) => hoodOf(ctx, id)).filter((x) => x && x.id !== h.id);
  if (!Array.isArray(h.box)) return [];
  const a = h.box, dx = 0.002, dy = 0.00136;
  return hoodsOf(ctx).filter((x) => x.id !== h.id && Array.isArray(x.box) && x.box[0] < a[2] + dx && x.box[2] > a[0] - dx && x.box[1] < a[3] + dy && x.box[3] > a[1] - dy);
}
// one line a building, dear to cheap; a bar shows how far it is from the median of the neighbourhood, to the right dearer
function ladder(ctx, list, m, kind) {
  const p = part('Buildings', `${whole(list.length)} with a price`), ul = el('div', 'hc-list hc-ladder'), mid = m ?? quantile(list.map((b) => b.m).sort(asc), 0.5);
  const lo = Math.min(mid * 0.85, list[list.length - 1].m), hi = Math.max(mid * 1.15, list[0].m), w = hi - lo || 1, zero = ((mid - lo) / w) * 100;
  const real = list.filter((b) => b.cls === 1), least = Math.min(8, list.length), pick = new Set(real.length > 8 ? [...real.slice(0, 4), ...real.slice(-4)] : real);
  for (let i = 0; pick.size < least && i < list.length; i++) { pick.add(list[i]); if (pick.size < least) pick.add(list[list.length - 1 - i]); }
  const line = (b) => {
    const at = ((b.m - lo) / w) * 100, r = press('hc-row', '', () => visit(ctx, b)), words = el('span', 'hc-words'), t = el('span', 'hc-axis'), i = el('i', b.cls === 1 ? '' : 'hatch'), v = el('span', 'hc-v');
    i.style.left = `${Math.min(at, zero)}%`; i.style.width = `${Math.abs(at - zero)}%`;
    t.style.setProperty('--zero', `${zero}%`); t.append(i);
    words.append(el('b', '', called(b)), el('small', '', [num(b.floors) ? many(b.floors, 'floor') : '', b.cls === 1 ? many(num(b.n) || 3, 'ad') : ''].filter(Boolean).join(' · ') || 'estimate'));
    v.append(el('b', '', tag(b))); if (b.cls !== 1) v.classList.add('soft');
    const d = Math.round((b.m / mid - 1) * 100);
    r.title = `${called(b)}: ${tag(b)} ₮ ${per(kind)}, ${d ? `${Math.abs(d)}% ${d > 0 ? 'over' : 'under'} the median` : 'at the median'}`;
    r.setAttribute('aria-label', `${r.title}${b.cls === 1 ? '' : ', estimated'}`);
    r.append(words, t, v);
    if (ctx.hover) { r.onpointerenter = (e) => { if (e.pointerType === 'mouse') ctx.hover(b); }; r.onpointerleave = r.onblur = () => ctx.hover(null); r.onfocus = () => ctx.hover(b); }
    return r;
  };
  const head = el('div', 'hc-row hc-mid'), t = el('span', 'hc-axis'), word = el('span', '', `median ${short(mid)}`);
  word.style.left = `${clamp(zero, 26, 74)}%`; t.append(word); head.append(el('span'), t, el('span'));
  head.setAttribute('aria-hidden', 'true');
  let all = false;
  const fill = () => { ul.replaceChildren(head, ...(all ? list : list.filter((b) => pick.has(b))).map(line)); };
  fill();
  p.append(key(list), ul);
  if (list.length > pick.size) {
    const more = press('hc-more', `All ${whole(list.length)} buildings`, () => { all = !all; fill(); more.textContent = all ? 'Show fewer' : `All ${whole(list.length)} buildings`; more.setAttribute('aria-expanded', String(all)); });
    more.setAttribute('aria-expanded', 'false'); p.append(more);
  }
  return p;
}
function bins(v) {                              // round steps, about ten bars; the far ends are counted, not drawn
  const lo = quantile(v, 0.02), hi = quantile(v, 0.98), raw = (hi - lo || lo * 0.1) / 10, ten = 10 ** Math.floor(Math.log10(raw)), step = ten * [1, 2, 5, 10].find((k) => k * ten >= raw * 0.8);
  const from = Math.floor(lo / step + 1e-9), to = Math.floor(hi / step + 1e-9), list = Array.from({ length: to - from + 1 }, (_, i) => [(from + i) * step, 0]);
  let left = 0;
  for (const x of v) { const i = Math.floor(x / step + 1e-9) - from; if (list[i]) list[i][1]++; else left++; }
  return { list, step, left };
}
function histogram(W, { list, step, left }, v, kind, s) {
  const total = list.reduce((a, b) => a + b[1], 0), most = Math.max(...list.map((b) => b[1])) || 1, n = list.length, w = W / n, base = 112, tall = 78;
  const from = list[0][0], x = (m) => ((m - from) / step) * w, p25 = v ? quantile(v, 0.25) : num(s?.p25), p75 = v ? quantile(v, 0.75) : num(s?.p75), mid = v ? quantile(v, 0.5) : num(s?.m);
  const fine = step < 0.0999 && kind === 'sale', word = (m) => short(m, fine);
  const box = el('div', 'hc-histo'), read = el('p', 'hc-read'), rest = () => { read.textContent = `Middle half: ${short(p25, kind === 'sale')} to ${short(p75, kind === 'sale')}`; };
  read.setAttribute('aria-live', 'polite');
  const g = picture(W, 134, `Price ${per(kind)}, ${many(total, 'ad')}. Half of them between ${short(p25, true)} and ${short(p75, true)}, median ${short(mid, true)}. Arrow keys read the bars.`, { tabindex: 0 });
  let peak = null;
  const bars = list.map(([a, c], i) => {
    const h = c ? Math.max(2, (c / most) * tall) : 0, r = Math.min(4, h, w / 3), left0 = w * i + 1.5, wide = Math.max(2, w - 3), inner = a + step > p25 && a < p75;
    const b = sv('path', { d: h ? `M${left0} ${base}V${base - h + r}q0 ${-r} ${r} ${-r}h${wide - 2 * r}q${r} 0 ${r} ${r}V${base}Z` : 'M0 0', class: inner ? 'bar in' : 'bar' });
    g.append(b);
    if (c === most && !peak) peak = sv('text', { x: w * (i + 0.5), y: base - h - 6, 'text-anchor': 'middle', class: 'v halo' }, many(c, 'ad'));
    return b;
  });
  g.append(sv('line', { x1: 0, x2: W, y1: base + 0.5, y2: base + 0.5, class: 'axis' }));
  const at = clamp(x(mid), 0, W), half = 46, name = sv('text', { x: clamp(at, half, W - half), y: base + 18, 'text-anchor': 'middle', class: 'v' }, `median ${short(mid, kind === 'sale')}`);
  g.append(sv('line', { x1: at, x2: at, y1: 14, y2: base + 5, class: 'mid' }), name);
  if (peak) g.append(peak);
  if (at - half > 40) g.append(sv('text', { x: 0, y: base + 18, class: 't' }, word(from)));
  if (at + half < W - 40) g.append(sv('text', { x: W, y: base + 18, 'text-anchor': 'end', class: 't' }, word(from + n * step)));
  let now = -1;
  const look = (i) => { bars[now]?.classList.remove('on'); now = i; if (i < 0) { rest(); return; } bars[i].classList.add('on'); read.textContent = `${word(list[i][0])} to ${word(list[i][0] + step)}: ${many(list[i][1], 'ad')}, ${Math.round((list[i][1] / (total + left)) * 100)}%`; };
  const spot = (e) => look(clamp(Math.floor((e.clientX - g.getBoundingClientRect().left) / w), 0, n - 1));
  g.addEventListener('pointermove', spot); g.addEventListener('pointerdown', spot);
  g.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') look(-1); });
  g.addEventListener('blur', () => look(-1));
  g.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (d) { e.preventDefault(); e.stopPropagation(); look(now < 0 ? (d > 0 ? 0 : n - 1) : clamp(now + d, 0, n - 1)); }
  });
  rest();
  box.append(read, g);
  return box;
}

// ---------- 3. the whole city
export function cityExtras(ctx) {
  const box = frame(ctx, 'hc-city'), kind = ctx.kind === 'rent' ? 'rent' : 'sale', c = ctx.homes?.city?.[kind] || {}, m = num(c.m), all = hoodsOf(ctx).filter((h) => num(h[kind]?.m) > 0);
  const go = (h) => () => { if (Array.isArray(h.c)) ctx.fly?.(h.c); ctx.open?.(h.id); };

  const hero = el('div', 'hc-hero'), big = el('strong');
  if (m) big.append(short(m, true), el('small', '', ' ₮')); else big.textContent = DASH;
  hero.append(big, el('span', 'hc-unit', per(kind)));
  box.append(hero, el('p', 'hc-quiet hc-under', num(c.p25) !== null && num(c.p75) !== null ? `City median. Middle half: ${short(c.p25, kind === 'sale')} to ${short(c.p75, kind === 'sale')}` : 'City median'));
  box.append(num(c.live) !== null && num(c.n) ? ring(c.live, c.n, `${whole(c.live)} of ${many(c.n, 'ad')} since ${monthOf(ctx.homes?.from)}`) : ring(0, 0, ''));

  if (all.length) {
    const need = all.map((h) => h[kind].m * ROOM).sort(asc), fits = (B) => { let k = 0; while (k < need.length && need[k] <= B) k++; return k; };
    const p = part(`Where is it enough for ${ROOM} m²?`, `${whole(all.length)} with a price`), a = answers(), hold = el('div');
    let mark = null;
    const pay = money(ctx, (B, byHand) => {
      const k = fits(B), next = need[k];
      a.say(`${sum(B)} ₮${kind === 'rent' ? ' a month' : ''} is enough in`, many(k, 'neighbourhood'), k === all.length ? 'That is all of them' : k ? `${Math.round((k / all.length) * 100)}% of those with a price${m ? `\nAt the city's median: ${Math.round(B / m)} m²` : ''}` : `The first one opens at ${sum(Number(next.toPrecision(3)))} ₮`);
      mark?.(B);
      if (byHand) ctx.mark?.(all.filter((h) => h[kind].m * ROOM <= B).map((h) => h.id));
    });
    hold.append(fit((W) => {                    // how the number grows with the budget, exactly above the slider
      const H = 54, M = pay.M, x = (B) => 11 + ((B - M.min) / (M.max - M.min)) * (W - 22), y = (k) => H - 2 - (k / all.length) * (H - 10), g = picture(W, H, `From ${fits(M.min)} neighbourhoods at ${sum(M.min)} to ${fits(M.max)} at ${sum(M.max)}`);
      const pts = Array.from({ length: 81 }, (_, i) => M.min + ((M.max - M.min) * i) / 80).map((B) => `${x(B).toFixed(1)} ${y(fits(B)).toFixed(1)}`), id = `hc-cut-${++serial}`, cut = sv('clipPath', { id }), past = sv('rect', { x: 0, y: 0, width: 0, height: H });
      cut.append(past);
      const area = `M${x(M.min)} ${H}L${pts.join('L')}L${x(M.max)} ${H}Z`, dot = sv('circle', { r: 5, class: 'me' });
      g.append(cut, sv('path', { d: area, class: 'area' }), sv('path', { d: area, class: 'area in', 'clip-path': `url(#${id})` }), sv('path', { d: `M${pts.join('L')}`, class: 'curve' }), dot);
      mark = (B) => { past.setAttribute('width', x(B)); dot.setAttribute('cx', x(B)); dot.setAttribute('cy', y(fits(B))); };
      mark(budgets[ctx.kind] ?? M.now);
      return g;
    }));
    p.append(a.box, hold, pay.box); box.append(p); pay.start();
  }

  const known = all.filter((h) => (num(h[kind].n) || 0) >= 10).sort((a, b) => b[kind].m - a[kind].m), top = known[0]?.[kind].m;
  const rank = (name, list) => {
    if (!list.length) return;
    const p = part(name, per(kind)), ul = el('div', 'hc-list');
    for (const h of list) ul.append(row({ name: nameOf(ctx, h), sub: many(h[kind].n, 'ad'), share: h[kind].m / top, value: short(h[kind].m, true), go: go(h) }));
    p.append(ul); box.append(p);
  };
  rank('Dearest', known.slice(0, 5));
  rank('Cheapest', known.slice(5).slice(-5).reverse());

  const best = hoodsOf(ctx).filter((h) => num(h.yield) !== null && (num(h.sale?.n) || 0) >= LEAST && (num(h.rent?.n) || 0) >= LEAST).sort((a, b) => b.yield - a.yield).slice(0, 5);
  if (best.length) {
    const p = part('Best yield', 'a year of rent against the price'), ul = el('div', 'hc-list');
    for (const h of best) ul.append(row({ name: nameOf(ctx, h), sub: `${whole(h.sale.n)} to buy · ${whole(h.rent.n)} to rent`, share: h.yield / best[0].yield, value: `${h.yield.toFixed(1)}%`, go: go(h) }));
    p.append(ul); box.append(p);
  }
  box.append(el('p', 'hc-foot', 'Dearest and cheapest: from 10 ads on. Yield: from 5 ads on both sides.'));
  return box;
}
