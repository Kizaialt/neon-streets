// Housing prices of Ulaanbaatar: coloured neighbourhoods and buildings, a bar to choose what is shown, and a panel with statistics,
// a ranking and a comparison. Money in the files is in million tugrik. Texts from the files go in with textContent only.
import { svg } from './icons.js?v=8';

// Khoroos at the city's edge are mostly bare mountains: there only the buildings take the colour, not the land
const mountains = (h) => h.kind === 'khoroo' && Array.isArray(h.box) && (h.box[2] - h.box[0]) * 74.6 * (h.box[3] - h.box[1]) * 111.2 > 14;
const FIRST_HASH = globalThis.neonHash ?? (typeof location === 'undefined' ? '' : location.hash); // before the map writes into it
const DATA = new URL('../data/ub/', import.meta.url);
const CITY = [106.917, 47.9185];
const NEAR = 14.2;                 // from here on a single building can be touched
const STEPS = {                    // cheap to dear: even steps of lightness, also for colour-blind eyes; on a light map more is darker
  night: ['#5a45c4', '#8d47cf', '#c455c0', '#ee6f98', '#fb9d6c', '#ffdc85'],
  sunset: ['#6a49c0', '#9f49bd', '#d0529f', '#f0707a', '#fb9f5f', '#ffe08a'],
  ocean: ['#3a62c4', '#2a86c4', '#22a9b5', '#4fc795', '#a6de72', '#fff08a'],
  gold: ['#7a5648', '#a0673f', '#c07f36', '#d99f3c', '#eec45f', '#fff0b8'],
  mono: ['#5c5c64', '#74747c', '#9898a0', '#b6b6bd', '#d6d6db', '#ffffff'],
  day: ['#f0a92e', '#ec7d4a', '#d9527a', '#a83c98', '#6f2f9c', '#3a1f78'],
};
const TURNS = {                    // less than nothing is blue, more than nothing is warm
  dark: ['#63cbff', '#3a86c8', '#2c5384', '#8c4a60', '#e0647c', '#ffb070'],
  light: ['#0f5f9e', '#4f97cf', '#a9cbe4', '#f0b9a6', '#e0655f', '#9c2350'],
};
const KIND_NAMES = { complex: 'Development', khoroolol: 'Khoroolol', area: 'Area', khoroo: 'Khoroo', district: 'District' };
const BY = {                       // what the map can show
  m: ['Per m²', 'Price per m²'], price: ['Flat', 'Whole flat'], change: ['Change', 'Change since the first month'], yield: ['Yield', 'Rent a year in percent of the price'], n: ['Ads', 'Number of ads'],
};
const SORTS = { m: 'Price per m²', price: 'Whole flat', change: 'Change', yield: 'Yield', n: 'Number of ads', size: 'Size', buildings: 'Buildings' };
const DISTRICTS = { 'хан-уул': 'Khan-Uul', баянзүрх: 'Bayanzurkh', баянгол: 'Bayangol', сүхбаатар: 'Sukhbaatar', чингэлтэй: 'Chingeltei', сонгинохайрхан: 'Songinokhairkhan', налайх: 'Nalaikh', багануур: 'Baganuur', багахангай: 'Bagakhangai' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HIDE = ['places', 'place-suburb', 'place-district', 'house-number'];
const SIGNS = {
  plus: 'M12 5V19M5 12H19', check: 'M5 12.25L10 17L19 7', link: 'M10 14L14 10M8.5 11.5L6.3 13.7A3.6 3.6 0 0 0 11.4 18.8L13.6 16.6M15.5 12.5L17.7 10.3A3.6 3.6 0 0 0 12.6 5.2L10.4 7.4',
  city: 'M4 20V10L10 7V20M10 20V4L20 8.5V20M3 20H21M14 11.5H16M14 15.5H16',
  rank: 'M5 6H19M5 12H14.5M5 18H10', compare: 'M6 19V10M12 19V5M18 19V13', up: 'M12 19V6M6.5 11L12 5.5L17.5 11', down: 'M12 5V18M6.5 13L12 18.5L17.5 13',
};

// ---------- small helpers
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const quiet = (fn, other) => { try { return fn(); } catch { return other; } };
const asc = (a, b) => a - b;
const RAD = Math.PI / 180;
function quantile(sorted, t) {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * t, a = Math.floor(i);
  return sorted[a] + ((sorted[a + 1] ?? sorted[a]) - sorted[a]) * (i - a);
}
const median = (list) => quantile(list.filter((v) => num(v) !== null).sort(asc), 0.5);
const digits = (v, n) => (v ? Number(v.toPrecision(n)) : 0);
const whole = (v) => Math.round(v).toLocaleString('en-US');
function short(v, exact) {                    // million tugrik
  if (v >= 1000) return `${(v / 1000).toFixed(v < 10000 ? 1 : 0)}B`;
  if (v >= 9.995) return `${exact && v < 100 ? v.toFixed(1) : Math.round(v)}M`;
  if (v >= 0.9995) return `${v.toFixed(exact ? 2 : 1)}M`;
  return `${v * 1000 < 10 ? Number((v * 1000).toFixed(1)) : Math.round(v * 1000)}K`;
}
const signed = (v, n = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(Math.abs(v) >= 10 ? 0 : n)}%`;
function show(v, by, unit = true) {           // a number the way people read it, a quiet dash when there is none
  if (num(v) === null) return '–';
  if (by === 'm' || by === 'price') return short(v) + (unit ? ' ₮' : '');
  if (by === 'change') return signed(v);
  if (by === 'yield') return `${v.toFixed(1)}%`;
  if (by === 'size') return `${Math.round(v)} m²`;
  return whole(v);
}
function rgb(hex) { return [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) || 0); }
function mix(a, b, t) { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
const fade = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
const light = (hex) => { const [r, g, b] = rgb(hex).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ink = (hex) => (1.05 / (light(hex) + 0.05) >= (light(hex) + 0.05) / 0.0595 ? '#ffffff' : '#170d22');   // the stronger contrast of the two
const monthName = (m, long) => { const n = MONTHS[Number(String(m).slice(5, 7)) - 1] || ''; return long ? `${n} ${String(m).slice(0, 4)}` : n.slice(0, 3); };
const clean = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function sv(tag, attrs, text) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  return e;
}
const sign = (name) => { const s = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'hm-i' }); s.append(sv('path', { d: SIGNS[name] })); return s; };
function press(cls, text, fn, label) {
  const b = el('button', cls, text);
  b.type = 'button';
  if (label) { b.setAttribute('aria-label', label); b.title = label; }
  b.onclick = fn;
  return b;
}

// Cyrillic and Latin meet in the middle: both become the same plain skeleton, so Zaisan finds Зайсан and Khan Uul finds Хан-Уул
const LATIN = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's',
  т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'q', ш: 'x', щ: 'x', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya' };
function skeleton(text) {
  return clean(text).toLowerCase().replace(/[\u0400-\u04ff]/g, (c) => LATIN[c] ?? c).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/kh/g, 'h').replace(/zh/g, 'j').replace(/ts/g, 'c').replace(/ch/g, 'q').replace(/sh/g, 'x').replace(/w/g, 'v').replace(/y/g, 'i').replace(/ie/g, 'e')
    .replace(/[^a-z0-9]+/g, ' ').replace(/([a-z])\1+/g, '$1').trim();
}

// The same numbers as in the file, worked out from single ads (for one building or one number of rooms)
function statsOf(ads, least = 5) {
  if (ads.length < least) return null;
  const m = ads.map((a) => a.m).filter((v) => v !== null).sort(asc), by = {}, months = {};
  for (const a of ads) {
    if (a.rooms) (by[a.rooms] = by[a.rooms] || []).push(a);
    (months[a.month] = months[a.month] || []).push(a.m);
  }
  const rooms = {};
  for (const r in by) if (by[r].length >= least) rooms[r] = { n: by[r].length, m: median(by[r].map((a) => a.m)), price: median(by[r].map((a) => a.price)), size: median(by[r].map((a) => a.size)) };
  return { n: ads.length, live: ads.filter((a) => a.live).length, m: quantile(m, 0.5), p25: quantile(m, 0.25), p75: quantile(m, 0.75), price: median(ads.map((a) => a.price)), size: median(ads.map((a) => a.size)),
    days: null, change: null, rooms, months: Object.keys(months).sort().map((k) => [k, months[k].length, months[k].length >= least ? median(months[k]) : null]) };
}

// ---------- shapes on the ground
function rings(ring) {                         // one ring, or a list of rings (the outer one first)
  if (!Array.isArray(ring) || !Array.isArray(ring[0])) return null;
  const list = (Array.isArray(ring[0][0]) ? ring : [ring]).filter((r) => Array.isArray(r) && r.length > 2);
  for (const r of list) { const a = r[0], b = r[r.length - 1]; if (a[0] !== b[0] || a[1] !== b[1]) r.push(a.slice()); }
  return list.length ? list : null;
}
function area(r) { let s = 0; for (let i = 1; i < r.length; i++) s += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; return s / 2; }
function inside(p, r) {
  let yes = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
function wider(r, metres) {                    // a building a little larger than itself, so that it covers the normal one
  const pts = r.slice(0, -1), k = Math.cos(pts[0][1] * RAD) * 111320, l = 110574, turn = area(r) > 0 ? 1 : -1, n = pts.length;
  const flat = pts.map((p) => [(p[0] - pts[0][0]) * k, (p[1] - pts[0][1]) * l]);
  const side = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1; return [(y / d) * turn, (-x / d) * turn]; };
  const out = flat.map((p, i) => {
    const a = side(flat[(i + n - 1) % n], p), b = side(p, flat[(i + 1) % n]), d = Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]);
    return [pts[0][0] + (p[0] + ((a[0] + b[0]) * metres) / d) / k, pts[0][1] + (p[1] + ((a[1] + b[1]) * metres) / d) / l];
  });
  out.push(out[0]);
  return out;
}
const middle = (r) => { let x = 0, y = 0; for (let i = 1; i < r.length; i++) { x += r[i][0]; y += r[i][1]; } return [x / (r.length - 1), y / (r.length - 1)]; };

export function startHomes(app) {
  const { map } = app, ENDING = new URL(import.meta.url).search;
  const side = document.getElementById('side');
  const st = { on: false, kind: 'sale', rooms: '0', by: 'm', view: '', hood: null, block: null, only: null, pins: [], sort: 'm', down: true, listDown: true, listAll: false, back: '' };
  let data = null, loading = null, styled = false, scale = { cuts: [], colours: [] }, cards = null;
  const adsOf = new Map();                     // hood id -> list of ads, null while loading, false when there is no file
  const roomsOf = new Map();                   // block id -> its numbers by kind and rooms

  // ---------- the files
  function load() {
    loading = loading || Promise.allSettled(['homes.json', 'blocks.json'].map((f) => fetch(new URL(f + '?v=8', DATA)).then((r) => { if (!r.ok) throw new Error(`${f} ${r.status}`); return r.json(); })))
      .then(([homes, blocks]) => {
        if (homes.status !== 'fulfilled' || !Array.isArray(homes.value?.hoods)) { loading = null; throw homes.reason || new Error('homes.json'); }
        data = prepare(homes.value, blocks.status === 'fulfilled' && Array.isArray(blocks.value) ? blocks.value : []);
        return data;
      });
    return loading;
  }
  function prepare(d, blocks) {
    const byId = new Map(), blockById = new Map();
    // the land of a neighbourhood can lie in several pieces; each piece is a list of rings (the outer one, then its holes)
    const hoods = d.hoods.map((h) => ({ ...h, parts: (Array.isArray(h?.rings) && h.rings.length ? h.rings : [h?.ring]).map((r) => rings(r)).filter(Boolean) })).filter((h) => h.parts.length && h.id != null && Array.isArray(h.c));
    hoods.forEach((h, i) => {
      for (const s of [h.sale, h.rent]) if (s && !(s.days > 0)) s.days = null;   // nought days means it was seen once only
      h.id = String(h.id); h.at = i + 1; h.blocks = []; h.size = h.parts.reduce((s, p) => s + Math.abs(area(p[0])), 0);
      h.find = [h.name, h.latin, ...(Array.isArray(h.aliases) ? h.aliases : [])].map(skeleton).filter(Boolean);
      byId.set(h.id, h);
    });
    // a big neighbourhood gets a hole where a small one lies in it: colours never mix
    const small = hoods.slice().sort((a, b) => a.size - b.size);
    small.forEach((h, i) => {
      for (const p of h.parts.map((x) => x[0])) {
        const mine = small.slice(i + 1).find((g) => g.box && h.box && p[0][0] >= g.box[0] && p[0][1] >= g.box[1] && p[0][0] <= g.box[2] && p[0][1] <= g.box[3] && g.parts.some((x) => p.every((q) => inside(q, x[0]))));
        const piece = mine?.parts.find((x) => p.every((q) => inside(q, x[0])));
        if (piece && !piece.slice(1).some((r) => inside(p[0], r))) piece.push(p);
      }
    });
    const list = [];
    for (const b of blocks) {
      const r = rings(b?.ring);
      if (!r || b.id == null) continue;
      const block = { ...b, at: list.length, rings: r, c: middle(r[0]), wide: quiet(() => wider(r[0], 0.7), r[0]), floors: num(b.levels) };
      list.push(block); blockById.set(b.id, block); byId.get(String(b.hood))?.blocks.push(block);
    }
    return { ...d, hoods, blocks: list, byId, blockById, cells: gridOf(list), full: false };
  }
  // Every building of the neighbourhoods, one time: columns, corners as running sums
  let buildings = null;
  function loadBuildings() {
    buildings = buildings || load().then(() => fetch(new URL('buildings.json?v=8', DATA))).then((r) => { if (!r.ok) throw new Error(`buildings.json ${r.status}`); return r.json(); }).then((d) => {
      unpack(d); shape = null; tagged = []; last = '';
      const s = quiet(() => map.getSource('homes-b'));
      if (s) s.setData(solids());
      if (st.on) { colours(); states(); force(); render(); }
    }).catch((e) => { console.warn('homes', e?.message || e); setTimeout(() => { buildings = null; }, 20000); });
    return buildings;
  }
  function unpack(d) {
    const list = [], byBlock = new Map(), hoods = d.hoods.map((id) => data.byId.get(String(id))), old = st.block?.id;
    const money = (m, c, n, p, s) => (c && m ? { m, cls: c, n: n || 0, price: p || null, size: s || null } : null);
    for (const h of data.hoods) { h.blocks = []; h.all = []; }
    for (let i = 0; i < d.id.length; i++) {
      const g = d.g[i], h = hoods[d.h[i]];
      if (!h || !g || g.length < 6) continue;
      let x = d.o[0] + g[0], y = d.o[1] + g[1];
      const ring = [[x / 1e6, y / 1e6]];
      for (let k = 2; k < g.length; k += 2) { x += g[k]; y += g[k + 1]; ring.push([x / 1e6, y / 1e6]); }
      ring.push(ring[0].slice());
      const b = { at: list.length, id: d.id[i], hood: h.id, res: d.res[i], nr: d.nr[i] ? String(d.nr[i]) : '', name: d.nm?.[i] || '', floors: d.fl[i] || null, year: d.yr[i] || null, ring, c: middle(ring), ground: Math.abs(area(ring)),
        month: d.t[i] ? `${2026 + Math.floor(d.t[i] / 12)}-${String((d.t[i] % 12) + 1).padStart(2, '0')}` : null,
        sale: money(d.sm[i] / 1000, d.sc[i], d.sn[i], d.sp[i] / 10, d.ss[i]), rent: money(d.rm[i] / 1e5, d.rc[i], d.rn[i], d.rp[i] / 100, d.rs[i]) };
      list.push(b); byBlock.set(b.id, b); h.all.push(b);
      if (b.sale?.cls === 1 || b.rent?.cls === 1) h.blocks.push(b);
    }
    for (const h of data.hoods) { const f = h.all.filter((b) => b.res && b.floors).map((b) => b.floors); h.usual = f.length > 4 ? clamp(Math.round(median(f)), 2, 12) : 5; }
    Object.assign(data, { blocks: list, blockById: byBlock, cells: gridOf(list), full: true });
    if (old) st.block = byBlock.get(old) || st.block;
  }
  function gridOf(list) {                      // squares of about 200 metres, so that labels only look at what is near
    const cells = new Map();
    for (const b of list) { const k = `${Math.floor(b.c[0] / 0.003)}|${Math.floor(b.c[1] / 0.002)}`; if (cells.has(k)) cells.get(k).push(b); else cells.set(k, [b]); }
    return cells;
  }
  let shape = null;                            // the buildings as the map wants them; colours are not in here
  function solids() {
    if (shape) return shape;
    shape = collection(data.blocks.map((b) => {
      const h = data.byId.get(String(b.hood)), r = b.ring && !Array.isArray(b.ring[0][0]) ? b.ring : b.rings[0];
      b.high = b.floors ? b.floors * 3.66 + 1.4 : b.res === 0 ? 5.5 : (h?.usual || 5) * 3.66 + 1.4;
      return { type: 'Feature', properties: { i: b.at, h: h?.at || 0, t: Math.round(b.high * 10) / 10, s: b.sale ? b.sale.cls || 1 : 0, r: b.rent ? b.rent.cls || 1 : 0 }, geometry: { type: 'Polygon', coordinates: [quiet(() => wider(r, 0.7), r)] } };
    }));
    return shape;
  }
  import(`./homes-cards.js${ENDING}`).then((m) => {
    cards = m;
    if (!document.querySelector('link[href*="homes-cards.css"]')) { const l = el('link'); l.rel = 'stylesheet'; l.href = new URL(`../css/homes-cards.css${ENDING}`, import.meta.url).href; document.head.append(l); }
    if (st.on && data) render();
  }).catch(() => { cards = null; });
  function asB(b, kind = st.kind) {            // what the cards of homes-cards.js are given
    const of = (s) => ({ m: s?.m ?? null, cls: s ? s.cls || 1 : 0, n: s?.n || 0, price: s?.price ?? null, size: s?.size ?? null });
    return { i: b.at, id: b.id, hood: b.hood, res: b.res ?? 1, nr: b.nr || '', name: clean(b.name), floors: b.floors || null, year: b.year || null, month: b.month || null, c: b.c, ...of(b[kind]), other: of(b[kind === 'sale' ? 'rent' : 'sale']) };
  }
  const ctx = () => ({
    homes: data, kind: st.kind, palette: app.palette,
    ads: (id) => adRows(String(id)), buildings: (id) => (data.byId.get(String(id))?.all || data.byId.get(String(id))?.blocks || []).map((b) => asB(b)),
    open: (id) => { const h = data.byId.get(String(id)); if (h) openHood(h, true); }, fly: (c) => map.flyTo({ center: c, zoom: Math.max(16, map.getZoom()), duration: 1400, essential: true }),
    openBuilding: (b) => { const x = data.blockById.get(b?.id); if (x) openBlock(x, true); },
    hover: (b) => { const x = b ? data.blockById.get(b.id) : null; if (x !== overB) { overB = x || null; states(); force(); } },
    mark: (ids) => { st.only = ids ? new Set([...ids].map(String)) : null; states(); },
  });
  const raws = new Map();
  const adRows = (id) => { if (!raws.has(id)) raws.set(id, fetch(new URL(`ads/${encodeURIComponent(id)}.json?v=8`, DATA)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((r) => (Array.isArray(r) ? r : [])).catch(() => { raws.delete(id); return []; })); return raws.get(id); };
  async function loadAds(id) {
    if (adsOf.has(id)) return adsOf.get(id);
    adsOf.set(id, null);
    try {
      const raw = await adRows(id), list = [];
      if (!raws.has(id)) throw new Error('ads');
      for (const a of raw) {
        if (!Array.isArray(a) || num(a[4]) === null) continue;
        list.push({ kind: a[0] ? 'rent' : 'sale', month: /^\d{4}-\d\d$/.test(a[1]) ? a[1] : '', rooms: num(a[2]) ? String(clamp(Math.round(a[2]), 1, 4)) : '', real: num(a[2]), size: num(a[3]), price: a[4], m: num(a[5]), live: !!a[6], block: a[7] || 0 });
      }
      adsOf.set(id, list);
      const by = {};
      for (const a of list) if (a.block && a.rooms) (by[`${a.block}|${a.kind}|${a.rooms}`] = by[`${a.block}|${a.kind}|${a.rooms}`] || []).push(a);
      for (const k in by) if (by[k].length >= 3) roomsOf.set(k, { n: by[k].length, m: median(by[k].map((a) => a.m)), price: median(by[k].map((a) => a.price)) });
    } catch { adsOf.set(id, false); }
    return adsOf.get(id);
  }

  // ---------- numbers
  const free = () => st.by === 'change' || st.by === 'yield';          // these exist for all rooms together only
  const rooms = () => (free() ? '0' : st.rooms);
  function value(h, by = st.by, kind = st.kind, room = by === st.by ? rooms() : st.rooms) {
    if (by === 'yield' || by === 'buildings') return num(h[by]);
    const s = h[kind];
    if (!s) return null;
    if (room === '0' || by === 'change' || by === 'days') return num(s[by]);
    return num(s.rooms?.[room]?.[by]);
  }
  const sure = (s) => !!s && s.cls !== 2;      // three ads or more in the building itself
  function blockValue(b) {                     // only what is measured
    if (!sure(b[st.kind]) && rooms() === '0') return null;
    if (st.by === 'change') return null;
    if (st.by === 'yield') return b.sale && b.rent && sure(b.sale) && sure(b.rent) && num(b.sale.m) && num(b.rent.m) !== null ? (b.rent.m * 1200) / b.sale.m : null;
    const s = rooms() === '0' ? b[st.kind] : roomsOf.get(`${b.id}|${st.kind}|${rooms()}`);
    return s ? num(s[st.by]) : null;
  }
  const nameOf = (h) => clean((app.settings.lang === 'en' ? h.latin || h.name : h.name || h.latin) || h.id);
  const blockName = (b) => clean(b.name) || (b.nr ? (/^\d+\p{L}?$/u.test(clean(b.nr)) ? `Building ${clean(b.nr)}` : clean(b.nr)) : 'Building');
  const districtOf = (h) => (app.settings.lang === 'en' && DISTRICTS[clean(h.district).toLowerCase()]) || clean(h.district).replace(/(^|[\s-])(\p{Ll})/gu, (t, a, b) => a + b.toUpperCase());
  const subOf = (h) => [KIND_NAMES[h.kind], districtOf(h)].filter((t, i) => t && !(i && t === nameOf(h))).join(' · ');
  const roomWord = (r) => (r === '4' ? '4+ rooms' : r === '1' ? '1 room' : `${r} rooms`);

  function makeScale(values) {
    const v = values.filter((x) => num(x) !== null).sort(asc), dark = app.palette.dark !== false;
    if (st.by === 'change') {
      const wide = quantile(v.map(Math.abs).sort(asc), 0.65) || 4, one = Math.max(1, Math.round(wide / 1.5));
      return { cuts: [-2 * one, -one, 0, one, 2 * one], colours: TURNS[dark ? 'dark' : 'light'] };
    }
    const colours = STEPS[app.palette.id] || STEPS[dark ? 'night' : 'day'];
    for (const n of [2, 3, 4]) {
      const cuts = [1, 2, 3, 4, 5].map((i) => digits(quantile(v, i / 6) || 0, n));
      if (new Set(cuts).size === 5) return { cuts, colours };
    }
    const cuts = [...new Set([1, 2, 3, 4, 5].map((i) => quantile(v, i / 6) || 0))].filter((c) => c > 0);
    return { cuts, colours: cuts.length ? Array.from({ length: cuts.length + 1 }, (_, i) => colours[Math.round((i * 5) / cuts.length)]) : [colours[3]] };
  }
  const colourOf = (v, s = scale) => (num(v) === null ? null : s.colours[s.cuts.filter((c) => v >= c).length]);

  // ---------- on the map
  const zoom = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
  const collection = (features) => ({ type: 'FeatureCollection', features });
  function rescale() {
    scale = makeScale(data.hoods.map((h) => value(h)));
    for (const h of data.hoods) h.colour = colourOf(value(h));
  }
  function shapes() {
    rescale();
    const p = app.palette, none = mix(p.bg, p.soft, p.dark === false ? 0.3 : 0.22), light = p.dark === false ? p.text : '#ffffff';
    const areas = [], points = [];
    for (const h of data.hoods) {
      const v = value(h), c = h.colour;
      areas.push({ type: 'Feature', id: h.at, properties: { hood: h.id, colour: (mountains(h) ? none : c) || none, edge: c ? mix(c, light, p.dark === false ? 0.45 : 0.5) : none, has: c ? 1 : 0, big: h.size }, geometry: { type: 'MultiPolygon', coordinates: h.parts } });
      points.push({ type: 'Feature', id: h.at, properties: { hood: h.id, name: nameOf(h), value: c ? show(v, st.by, st.by === 'm' || st.by === 'price') : '', wide: Math.round(Math.sqrt(Math.max(...h.parts.map((x) => Math.abs(area(x[0])))) * 0.67) * 111000), n: -(value(h, 'n') || 0) }, geometry: { type: 'Point', coordinates: h.c } });
    }
    return [collection(areas), collection(points)];
  }
  // One colour for a neighbourhood and all its buildings: full where the building has its own price, calmer where it is worked out
  const flag = () => (st.kind === 'rent' ? 'r' : 's');
  function tint(change) {
    const groups = {}, out = [];
    for (const h of data.hoods) if (h.colour) (groups[h.colour] = groups[h.colour] || []).push(h.at);
    for (const c in groups) out.push(groups[c], change(c));
    return out.length ? ['match', ['get', 'h'], ...out, blank()] : blank();
  }
  const blank = () => (app.palette.dark === false ? '#e2d9cc' : mix(app.palette.bg, app.palette.soft, 0.24));
  function paints() {
    const p = app.palette, day = p.dark === false, tall = app.settings.buildings === false ? 0 : num(app.settings.height) ?? 1, one = ['==', ['get', flag()], 1];
    const body = ['let', 'c', ['to-color', ['case', one, tint((c) => c), tint((c) => mix(c, p.bg, day ? 0.3 : 0.34))]],
      ['case', ['boolean', ['feature-state', 'on'], false], p.text, ['boolean', ['feature-state', 'over'], false], ['interpolate', ['linear'], 0.25, 0, ['var', 'c'], 1, ['to-color', day ? p.text : '#ffffff']], ['var', 'c']]];
    const t = ['+', 0.4, ['*', ['get', 't'], tall]], up = (more) => zoom(13, more, 14, ['+', t, more]), sel = st.hood ? st.hood.at : -1, mine = ['==', ['get', 'h'], sel];
    const lid = tint((c) => mix(c, day ? p.text : '#ffffff', day ? 0.35 : 0.45));
    return { sel, one, mine, body, lid, up, dim: st.hood ? 0.3 : 0.94, dimLid: st.hood ? 0.25 : 1 };
  }
  const SOLID = ['homes-b', 'homes-b-on', 'homes-b-lid', 'homes-b-lid-on'];
  let drawnWith = '';
  function colours() {                         // price, rent, rooms, palette or the chosen neighbourhood changed
    if (!map.getLayer('homes-b')) return;
    const w = paints(), set = (id, key, v) => map.setPaintProperty(id, `fill-extrusion-${key}`, v), now = JSON.stringify([w.body, w.lid]);
    if (now !== drawnWith) {
      drawnWith = now;
      for (const id of ['homes-b', 'homes-b-on']) set(id, 'color', w.body);
      for (const id of ['homes-b-lid', 'homes-b-lid-on']) set(id, 'color', w.lid);
      map.setFilter('homes-b-lid', w.one);
    }
    if (map.getLayer('homes-whole')) map.setFilter('homes-whole', w.mine);
    map.setFilter('homes-b-on', w.mine); map.setFilter('homes-b-lid-on', ['all', w.one, w.mine]);
    set('homes-b', 'opacity', zoom(13, 0, 13.8, w.dim)); set('homes-b-lid', 'opacity', zoom(14, 0, 14.6, w.dimLid));
  }
  const given = {};                            // what the map has already: the same again would only make it work for nothing
  const wordsOf = (d) => JSON.stringify(d.features.map((f) => f.properties));   // the shapes themselves never change
  function give(id, d) {
    const now = wordsOf(d);
    if (given[id] !== now) { given[id] = now; map.getSource(id).setData(d); }
  }
  let kept = [];                               // what the map looked like before, to put it back
  function draw() {
    if (!st.on || !styled || !data) return;
    quiet(() => {
      const [areas, points] = shapes();
      if (map.getSource('homes')) {
        give('homes', areas); give('homes-names', points); colours();
      } else {
        given.homes = wordsOf(areas); given['homes-names'] = wordsOf(points);
        const p = app.palette, layers = map.getStyle().layers, day = p.dark === false;
        const dim = ['boolean', ['feature-state', 'dim'], false], seen = (v) => ['*', v, ['case', ['==', ['get', 'has'], 1], 1, 0.5], ['case', dim, 0.35, 1]];
        const first = (test) => layers.find(test)?.id, words = first((l) => l.type === 'symbol');
        const ground = map.getLayer('path') ? 'path' : first((l) => /^road/.test(l.id)) || words, below = map.getLayer('buildings-3d') ? 'buildings-3d' : words;
        map.addSource('homes', { type: 'geojson', data: areas }); map.addSource('homes-names', { type: 'geojson', data: points });
        map.addSource('homes-whole', { type: 'geojson', data: collection(data.hoods.filter((h) => Array.isArray(h.outline)).map((h) => ({ type: 'Feature', properties: { h: h.at }, geometry: { type: 'MultiLineString', coordinates: h.outline } }))) });
        map.addSource('homes-b', { type: 'geojson', data: solids(), promoteId: 'i', maxzoom: 15, buffer: 32, tolerance: 0.2 });
        map.addLayer({ id: 'homes-fill', type: 'fill', source: 'homes', layout: { 'fill-sort-key': ['-', 0, ['get', 'big']] },
          paint: { 'fill-color': ['get', 'colour'], 'fill-antialias': false, 'fill-opacity': zoom(13, seen(0.86), 14, seen(0.5), 15, seen(0.16), 16, seen(0.1)) } }, ground);
        map.addLayer({ id: 'homes-edge', type: 'line', source: 'homes', layout: { 'line-join': 'round' },
          paint: { 'line-color': ['get', 'edge'], 'line-width': zoom(10, 0.6, 13, 1.2, 16, 2), 'line-opacity': ['case', ['boolean', ['feature-state', 'over'], false], 1, dim, 0.4, 0.75] } }, below);
        const picked = ['boolean', ['feature-state', 'on'], false], pinned = ['boolean', ['feature-state', 'pin'], false];
        const w = paints(), solid = (id, filter, color, base, height, opacity, minzoom) => map.addLayer({ id, type: 'fill-extrusion', source: 'homes-b', minzoom, filter,
          paint: { 'fill-extrusion-color': color, 'fill-extrusion-base': base, 'fill-extrusion-height': height, 'fill-extrusion-opacity': opacity, 'fill-extrusion-opacity-transition': { duration: 250, delay: 0 }, 'fill-extrusion-vertical-gradient': !day } }, words);
        solid('homes-b', ['has', 'h'], w.body, 0, w.up(0), zoom(13, 0, 13.8, w.dim), 13);
        solid('homes-b-lid', w.one, w.lid, w.up(0), w.up(1.2), zoom(14, 0, 14.6, w.dimLid), 14);
        solid('homes-b-on', w.mine, w.body, 0, w.up(0.3), zoom(13, 0, 13.6, 0.98), 13);
        solid('homes-b-lid-on', ['all', w.one, w.mine], w.lid, w.up(0.3), w.up(1.6), zoom(14, 0, 14.6, 1), 14);
        drawnWith = JSON.stringify([w.body, w.lid]);
        // the chosen neighbourhood keeps its border on top of everything, white over dark
        map.addLayer({ id: 'homes-under', type: 'line', source: 'homes', layout: { 'line-join': 'round' }, paint: { 'line-color': day ? '#ffffff' : '#000000', 'line-width': zoom(10, 5, 13, 9), 'line-opacity': ['case', picked, 0.5, 0] } }, below);
        map.addLayer({ id: 'homes-whole', type: 'line', source: 'homes-whole', filter: w.mine, paint: { 'line-color': day ? p.text : '#ffffff', 'line-width': 1.5, 'line-opacity': 0.6, 'line-dasharray': [3, 3] } }, below);
        map.addLayer({ id: 'homes-pick', type: 'line', source: 'homes', layout: { 'line-join': 'round' },
          paint: { 'line-color': ['case', picked, day ? p.text : '#ffffff', p.accent2], 'line-width': zoom(10, ['case', picked, 2, 1.5], 13, ['case', picked, 3, 2], 16, ['case', picked, 4.5, 2]), 'line-opacity': ['case', picked, 1, pinned, 1, ['boolean', ['feature-state', 'over'], false], 0.8, 0] } }, below);
        const both = ['format', ['get', 'name'], { 'font-scale': 0.82 }, '\n', {}, ['get', 'value'], { 'font-scale': 1.12 }];
        // a name appears when its own ground is wide enough to be seen (34 points), so no number stands on a neighbour's colour
        const wide = ['step', ['zoom'], ['>=', ['get', 'wide'], 1700]];
        for (let z = 10; z < 15.5; z += 0.5) wide.push(z, ['>=', ['get', 'wide'], Math.round((34 * 52400) / 2 ** z)]);
        map.addLayer({ id: 'homes-names', type: 'symbol', source: 'homes-names', minzoom: 9.5, filter: wide,
          layout: { 'text-field': ['step', ['zoom'], ['case', ['==', ['get', 'value'], ''], '', both], 13.6, ['case', ['==', ['get', 'value'], ''], ['get', 'name'], both]],
          'text-font': ['Noto Sans Bold'], 'text-size': zoom(10, 10.5, 13, 13.5, 16, 17), 'text-max-width': 9, 'text-line-height': 1.15, 'text-padding': 7, 'symbol-sort-key': ['get', 'n'] },
          paint: { 'text-color': ['case', dim, fade(p.label, 0.45), p.label], 'text-halo-color': ['case', dim, fade(p.halo, 0.4), fade(p.halo, 0.88)], 'text-halo-width': 1.7, 'text-halo-blur': 0.3, 'text-opacity': zoom(14.8, 1, 15.4, 0) } });
        soften();
      }
      states();
    });
  }
  // Colours have to win: no round signs, no second names, quiet normal buildings
  function soften() {
    const p = app.palette, day = p.dark === false;
    kept = [];
    const paint = (id, key, v) => { if (map.getLayer(id)) { kept.push([id, key, map.getPaintProperty(id, key)]); map.setPaintProperty(id, key, v); } };
    for (const id of HIDE) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
    if (map.getLayer('place-city')) map.setLayerZoomRange('place-city', 3, 10);
    paint('buildings-3d', 'fill-extrusion-color', day ? '#e9e2d8' : mix(p.bg, p.soft, 0.24));
    if (app.settings.buildings === false) paint('buildings-flat', 'fill-color', day ? '#e9e2d8' : mix(p.bg, p.soft, 0.2)); else paint('buildings-flat', 'fill-opacity', 0);
    for (const road of ['motorway', 'trunk', 'primary', 'secondary']) {
      paint(`road-glow-${road}`, 'line-opacity', 0.12);
      for (const part of ['road', 'bridge']) paint(`${part}-${road}`, 'line-color', day ? '#ffffff' : mix(p.bg, p.soft, road === 'secondary' ? 0.3 : 0.5));
    }
  }
  function erase() {
    quiet(() => {
      for (const id of ['homes-names', ...SOLID, 'homes-pick', 'homes-whole', 'homes-under', 'homes-edge', 'homes-fill']) if (map.getLayer(id)) map.removeLayer(id);
      for (const id of ['homes', 'homes-names', 'homes-b', 'homes-whole']) if (map.getSource(id)) map.removeSource(id);
      for (const id of HIDE) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible');
      if (map.getLayer('place-city')) map.setLayerZoomRange('place-city', 3, 14.5);
      for (const [id, key, v] of kept) if (map.getLayer(id)) map.setPaintProperty(id, key, v);
      kept = [];
    });
    pens.clearRect(0, 0, tags.width, tags.height); tagged = []; last = '';
  }
  let over = null, overB = null;
  function states() {
    quiet(() => {
      map.removeFeatureState({ source: 'homes' }); map.removeFeatureState({ source: 'homes-names' });
      for (const h of data.hoods) {
        const on = h === st.hood && !!st.view, dim = st.only ? !st.only.has(h.id) : !!st.hood && !on, s = { on, dim, pin: st.view === 'compare' && st.pins.includes(h), over: h === over };
        if (s.on || s.pin || s.over || dim) map.setFeatureState({ source: 'homes', id: h.at }, s);
        if (dim) map.setFeatureState({ source: 'homes-names', id: h.at }, { dim });
      }
      map.removeFeatureState({ source: 'homes-b' });
      if (overB) map.setFeatureState({ source: 'homes-b', id: overB.at }, { over: true });
      if (st.block) map.setFeatureState({ source: 'homes-b', id: st.block.at }, { on: true });
    });
  }

  // ---------- prices floating over the buildings: a sheet of its own, because the map cannot lift its letters off the ground
  const tags = el('canvas', 'hm-tags'), pens = tags.getContext('2d');
  tags.setAttribute('aria-hidden', 'true');
  map.getCanvas().after(tags);
  let tagged = [];
  function lift() {                            // gives a function: place and height in metres -> point on the screen
    const c = map.getCenter(), box = map.getContainer(), W = box.clientWidth, H = box.clientHeight, pad = map.getPadding();
    const b = map.getBearing() * RAD, t = map.getPitch() * RAD, size = 512 * 2 ** map.getZoom();
    const fov = (quiet(() => map.getVerticalFieldOfView()) || 36.87) * RAD, far = H / 2 / Math.tan(fov / 2);
    const mx = (lng) => (lng / 360 + 0.5) * size, my = (lat) => (0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / (2 * Math.PI)) * size;
    const x0 = mx(c.lng), y0 = my(c.lat), metre = size / (40075016.7 * Math.cos(c.lat * RAD));
    const cx = W / 2 + ((pad.left || 0) - (pad.right || 0)) / 2, cy = H / 2 + ((pad.top || 0) - (pad.bottom || 0)) / 2;
    return (p, high) => {
      const e = mx(p[0]) - x0, n = y0 - my(p[1]), z = high * metre;
      const x = e * Math.cos(b) - n * Math.sin(b), y = e * Math.sin(b) + n * Math.cos(b), deep = far + y * Math.sin(t) - z * Math.cos(t);
      if (deep < far * 0.2) return null;
      const k = far / deep;
      return [cx + x * k, cy - (y * Math.cos(t) + z * Math.sin(t)) * k, deep];
    };
  }
  // Which buildings get a label is decided when the map rests (and five times a second on the way); in between the chosen ones only move
  let last = '', chosen = 0;
  const widths = new Map(), FONT = { one: '700 12.5px Inter, system-ui, sans-serif', two: '600 11.5px Inter, system-ui, sans-serif' };
  const width = (text, f) => { const k = f + text; if (!widths.has(k)) { pens.font = FONT[f]; widths.set(k, pens.measureText(text).width); } return widths.get(k); };
  const force = () => { chosen = 0; last = ''; drawTags(); };
  const roof = (b, z) => ((b.high || 5) * (app.settings.buildings === false ? 0 : num(app.settings.height) ?? 1) + 1) * clamp(z - 13, 0, 1);
  function tagOf(b, long) {                    // the words on a building: its own price, or a worked out one with a wave before it
    const v = blockValue(b), guess = v === null && st.by === 'm' && rooms() === '0' && b[st.kind]?.cls === 2 ? num(b[st.kind].m) : null;
    if (v === null && guess === null) return null;
    const text = v !== null ? show(v, st.by, false) : `≈${show(guess, 'm', false)}`, nr = clean(b.nr);
    return { sure: v !== null, text: long ? [nr.length < 9 ? nr : '', text, b.floors ? `${b.floors}F` : ''].filter(Boolean).join(' · ') : text };
  }
  function choose(at, W, H, z) {
    const low = small(), least = low ? 15 : 14.7, long = z >= (low ? 17 : 16.5), guesses = z > (low ? 15.7 : 15.4), close = z >= 16.5, most = close ? (low ? 44 : 120) : low ? 26 : 60;
    tagged = [];
    if (z < least) return;
    const v = map.getBounds(), found = [], x0 = Math.floor(v.getWest() / 0.003), x1 = Math.floor(v.getEast() / 0.003), y0 = Math.floor(v.getSouth() / 0.002), y1 = Math.floor(v.getNorth() / 0.002);
    const look = (b) => {
      if (st.hood && String(b.hood) !== st.hood.id) return;
      const s = b[st.kind], one = sure(s);
      if (!s || (!one && !guesses && b !== st.block && b !== overB)) return;
      const q = at(b.c, roof(b, z));
      if (q && q[0] > -30 && q[0] < W + 30 && q[1] > 0 && q[1] < H + 30) found.push([b, q, b === st.block ? 3 : b === overB ? 2 : one ? 1 : 0]);
    };
    if ((x1 - x0) * (y1 - y0) > data.cells.size) data.blocks.forEach(look);
    else for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) data.cells.get(`${x}|${y}`)?.forEach(look);
    found.sort((a, b) => b[2] - a[2] || (a[2] ? (b[0][st.kind].n || 0) - (a[0][st.kind].n || 0) : (b[0].ground || 0) - (a[0].ground || 0)) || a[0].at - b[0].at);
    let soft = 0;
    for (const [b, q, rank] of found) {
      let t = tagOf(b, long);
      if (!t || (!t.sure && soft >= (close ? most : most / 2) && rank < 2)) continue;
      const n = b[st.kind]?.n || 0, k = (t.sure ? (n >= 8 ? 1.16 : n >= 5 ? 1.08 : 1) : 1) * (b === overB ? 1.08 : 1), stem = t.sure ? 9 : 4, air = t.sure ? 5 : close ? 8 : 14;
      const h = (t.sure ? 24 : 20) * k, y = q[1] - stem - h;
      let w = 0, x = 0;
      const fits = () => {
        w = (Math.round(width(t.text, t.sure ? 'one' : 'two')) + 18) * k; x = q[0] - w / 2;
        return !tagged.some((g) => x < g.x + g.w + air && x + w + air > g.x && y < g.y + g.h + air && y + h + air > g.y);
      };
      if (!fits() && !(long && (t = tagOf(b, false)) && fits())) continue;   // no room for number and floors: the price alone
      if (!close && !t.sure && !rank && tagged.some((g) => g.text === t.text && g.b.hood === b.hood && Math.hypot(g.q[0] - q[0], g.q[1] - q[1]) < (z < 16 ? 160 : 60))) continue;
      if (!t.sure) soft++;
      tagged.push({ b, x, y, w, h, k, stem, q, rank, ...t });
      if (tagged.length >= most) break;
    }
  }
  function drawTags() {
    if (!st.on || !data || !styled) return;
    const box = map.getContainer(), W = box.clientWidth, H = box.clientHeight, low = small(), ratio = Math.min(low ? 2 : 3, window.devicePixelRatio || 1), z = map.getZoom(), c = map.getCenter(), pad = map.getPadding();
    const now = [c.lng, c.lat, z, map.getPitch(), map.getBearing(), W, H, ratio, pad.top, pad.bottom, pad.left, pad.right].join();
    if (now === last) return;
    last = now;
    if (tags.width !== Math.round(W * ratio) || tags.height !== Math.round(H * ratio)) { tags.width = Math.round(W * ratio); tags.height = Math.round(H * ratio); }
    pens.setTransform(ratio, 0, 0, ratio, 0, 0);
    pens.clearRect(0, 0, W, H);
    const at = lift(), time = performance.now(), p = app.palette;
    if (!chosen || time - chosen > 200) { choose(at, W, H, z); chosen = time; }
    else for (const t of tagged) { const q = at(t.b.c, roof(t.b, z)); t.off = !q; if (q) { t.q = q; t.x = q[0] - t.w / 2; t.y = q[1] - t.stem - t.h; } }
    const seen = clamp((z - (low ? 15 : 14.7)) / 0.3, 0, 1), soft = clamp((z - (low ? 15.7 : 15.4)) / 0.15, 0, 1);
    if (!seen || !tagged.length) return;
    pens.textAlign = 'center'; pens.textBaseline = 'middle';
    for (const t of tagged.slice().sort((a, b) => (a.rank > 1 ? a.rank : 0) - (b.rank > 1 ? b.rank : 0) || b.q[2] - a.q[2])) {
      if (t.off) continue;
      const on = t.b === st.block, step = data.byId.get(String(t.b.hood))?.colour || p.soft, back = on ? p.text : step, x = t.q[0], cy = t.y + t.h / 2;
      pens.globalAlpha = t.rank > 1 || t.sure ? seen : soft;
      pens.beginPath(); pens.roundRect(t.x, t.y, t.w, t.h, t.h / 2);
      if (t.sure) {
        pens.moveTo(x - 5, t.y + t.h - 0.5); pens.lineTo(x, t.y + t.h + t.stem - 3); pens.lineTo(x + 5, t.y + t.h - 0.5); pens.closePath();
        pens.lineWidth = 3; pens.strokeStyle = fade(p.bg, 0.75); pens.stroke();
        pens.fillStyle = back; pens.fill();
        pens.fillStyle = ink(back);
      } else {
        pens.fillStyle = on ? p.text : fade(p.bg, p.dark === false ? 0.9 : 0.72); pens.fill();
        pens.lineWidth = 1; pens.strokeStyle = fade(step, 0.7); pens.stroke();
        pens.fillStyle = on ? ink(p.text) : fade(p.label, 0.85);
      }
      pens.font = t.sure ? FONT.one : FONT.two;
      if (t.k !== 1) pens.font = pens.font.replace(/([\d.]+)px/, (m, s) => `${(s * t.k).toFixed(2)}px`);
      pens.fillText(t.text, x, cy + 0.75);
    }
    pens.globalAlpha = 1;
  }
  map.on('render', drawTags);
  map.on('resize', force);
  map.on('moveend', () => { if (st.on && data) { force(); if (map.getZoom() > 12) loadBuildings(); } });

  async function nearAds() {                   // one number of rooms: the buildings in view need their single ads
    if (!st.on || !data || rooms() === '0' || map.getZoom() < NEAR - 0.4) return;
    const v = map.getBounds(), ask = data.hoods.filter((h) => h.box && !adsOf.has(h.id) && h.blocks.length && h.box[0] < v.getEast() && h.box[2] > v.getWest() && h.box[1] < v.getNorth() && h.box[3] > v.getSouth()).slice(0, 24);
    if (!ask.length) return;
    await Promise.all(ask.map((h) => loadAds(h.id)));
    draw();
  }
  map.on('moveend', () => {
    if (!st.on) return;
    nearAds();
  });

  // ---------- touching the map
  function hit(point) {
    if (!data) return null;
    const pad = small() ? 22 : 0, near = tagged.filter((g) => !g.off).map((g) => [g, Math.max(0, Math.abs(point.x - g.q[0]) - Math.max(g.w / 2 + 5, pad)) + Math.max(0, Math.abs(point.y - g.y - g.h / 2) - Math.max(g.h / 2 + 5, pad)), Math.hypot(point.x - g.q[0], point.y - g.y - g.h / 2)]).filter((g) => !g[1]).sort((a, b) => a[2] - b[2])[0];
    if (near) return { block: near[0].b };
    const layers = ['homes-b-on', 'homes-b', 'homes-fill'].filter((id) => map.getLayer(id));
    const found = layers.length ? map.queryRenderedFeatures([point.x, point.y], { layers }) : [];
    const s = map.getZoom() >= NEAR && found.find((f) => f.layer.id !== 'homes-fill'), b = s && data.blocks[s.properties.i];
    if (b && (b.res !== 0 || b[st.kind] || b.nr || b.name)) return { block: b };
    if (b) return { hood: data.byId.get(String(b.hood)) };
    const h = found.filter((f) => f.layer.id === 'homes-fill').map((f) => data.byId.get(String(f.properties.hood))).filter(Boolean).sort((x, y) => x.size - y.size)[0];
    return h ? { hood: h } : null;
  }
  const driving = () => !!document.querySelector('#sheet .tv-bar');
  function back() {                            // one step: building, neighbourhood, city
    if (st.view === 'hood' && st.block) openHood(st.hood); else if (st.view) closePanel();
  }
  map.on('click', (e) => {
    if (!st.on || !data || driving()) return;
    const f = quiet(() => hit(e.point));
    if (!f) { back(); return; }
    if (f.block) openBlock(f.block); else if (st.block && f.hood === st.hood) back(); else openHood(f.hood);
    if (small()) {                             // what was touched must not vanish behind the sheet
      const H = map.getContainer().clientHeight, free = H - (panel.classList.contains('low') ? 180 : panel.classList.contains('full') ? H * 0.92 : H * 0.52), top = 195;
      if (e.point.y > free - 50 || e.point.y < top + 40) map.panBy([0, e.point.y - (top + free) / 2 - 20], { duration: 500 });
      setTimeout(measure, 340);
    }
  });
  map.on('mousemove', (e) => {
    if (!st.on || !data || e.originalEvent.buttons) return;
    const f = quiet(() => hit(e.point)), touch = matchMedia('(hover: none)').matches, h = (!touch && f?.hood) || null, b = (!touch && f?.block) || null;
    map.getCanvas().style.cursor = f ? 'pointer' : '';
    if (h !== over || b !== overB) { const other = b !== overB; over = h; overB = b; states(); if (other) force(); }
  });
  map.on('mouseout', () => { if (over || overB) { over = overB = null; if (st.on) { states(); force(); } } });

  // ---------- flying
  const small = () => matchMedia('(max-width: 599px)').matches;
  function room() {                            // the part of the screen that is free
    const box = map.getContainer(), W = box.clientWidth, H = box.clientHeight, open = !!st.view, low = small();
    const p = low ? { top: 180, bottom: open ? (panel.classList.contains('low') ? 190 : Math.round(H * 0.52)) + 16 : 40, left: 24, right: 74 } : { top: 200, bottom: 50, left: 40, right: open ? 500 : 90 };
    if (p.top + p.bottom > H - 90) p.top = Math.max(0, H - 90 - p.bottom);
    if (p.left + p.right > W - 90) { p.left = 10; p.right = Math.max(10, W - 110); }
    return p;
  }
  function flyHood(h) {
    if (!Array.isArray(h.box)) { map.flyTo({ center: h.c, zoom: 15, duration: 1800 }); return; }
    map.fitBounds([[h.box[0], h.box[1]], [h.box[2], h.box[3]]], { padding: room(), maxZoom: 16.2, pitch: 45, bearing: map.getBearing(), duration: 1800, essential: true });
  }
  function flyBlock(b) {
    const p = room();
    map.flyTo({ center: b.c, zoom: Math.max(17, Math.min(18, map.getZoom())), pitch: small() ? 45 : 55, offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2], duration: 1800, essential: true });
  }

  // ---------- the bar at the top
  const bar = el('section', 'card hm-bar');
  bar.setAttribute('aria-label', 'Housing prices');
  bar.hidden = true;
  function choice(name, label, items, now, pick) {
    const g = el('div', `hm-seg hm-${name}`);
    g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
    for (const [id, text, long] of items) {
      const b = press('', text, () => { pick(id); refresh(); });
      if (long) { b.setAttribute('aria-label', long); b.title = long; }
      g.append(b);
    }
    g.sync = () => [...g.children].forEach((b, i) => b.setAttribute('aria-pressed', String(items[i][0] === now())));
    return g;
  }
  const kindSeg = choice('kind', 'Buy or rent', [['sale', 'Buy'], ['rent', 'Rent']], () => st.kind, (id) => { st.kind = id; });
  const roomSeg = choice('rooms', 'Rooms', [['0', 'All', 'All rooms'], ['1', '1', '1 room'], ['2', '2', '2 rooms'], ['3', '3', '3 rooms'], ['4', '4+', '4 rooms and more']], () => rooms(), (id) => { if (free()) st.by = 'm'; st.rooms = id; nearAds(); });
  const bySeg = choice('by', 'What the colours show', Object.entries(BY).map(([id, t]) => [id, t[0], t[1]]), () => st.by, (id) => { st.by = id; st.sort = id; st.down = true; nearAds(); });
  const legendBox = el('div', 'hm-legend'), note = el('p', 'hm-note'), low = el('div', 'hm-low'), top = el('div', 'hm-top');
  legendBox.setAttribute('role', 'button'); legendBox.tabIndex = 0; legendBox.title = 'The whole city';
  const cityView = () => (st.view === 'city' ? closePanel() : open('city'));
  legendBox.onclick = cityView; legendBox.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cityView(); } };
  const cityButton = press('hm-pill', '', cityView);
  cityButton.append(sign('city'), el('span', '', 'City'));
  const rankButton = press('hm-pill', '', () => (st.view === 'rank' ? closePanel() : open('rank'))), compareButton = press('hm-pill', '', () => (st.view === 'compare' ? closePanel() : open('compare')));
  rankButton.append(sign('rank'), el('span', '', 'Ranking')); compareButton.append(sign('compare'), el('span', '', 'Compare'));
  const pills = el('div', 'hm-pills');
  pills.append(cityButton, rankButton, compareButton);
  top.append(kindSeg, roomSeg, bySeg); low.append(legendBox, note, pills); bar.append(top, low);
  document.body.append(bar);

  function legend() {
    if (!data) return;
    const s = scale, steps = el('div', 'hm-steps'), cuts = el('div', 'hm-cuts');
    for (const c of s.colours) { const i = el('i'); i.style.background = c; steps.append(i); }
    s.cuts.forEach((c, i) => { const t = el('span', '', st.by === 'change' ? (c ? `${c > 0 ? '+' : '−'}${Math.abs(c)}%` : '0') : show(c, st.by, false)); t.style.left = `${((i + 1) / s.colours.length) * 100}%`; cuts.append(t); });
    legendBox.replaceChildren(steps, cuts);
    legendBox.setAttribute('aria-label', `${BY[st.by][1]}: ${s.colours.length} steps, from under ${show(s.cuts[0], st.by)} to over ${show(s.cuts[s.cuts.length - 1], st.by)}`);
  }
  function syncBar() {
    kindSeg.sync(); roomSeg.sync(); bySeg.sync();
    roomSeg.classList.toggle('quiet', free());
    compareButton.lastChild.textContent = st.pins.length ? `Compare ${st.pins.length}` : 'Compare';
    cityButton.setAttribute('aria-pressed', String(st.view === 'city')); rankButton.setAttribute('aria-pressed', String(st.view === 'rank')); compareButton.setAttribute('aria-pressed', String(st.view === 'compare'));
    if (!data) return;
    const n = num(data.apartments) ?? num(data.listings), from = data.from && monthName(data.from, true), to = data.to && monthName(data.to, true);
    const span = from && to ? (from.slice(-4) === to.slice(-4) ? `${from.slice(0, -5)} to ${to}` : `${from} to ${to}`) : '';
    note.textContent = ['Live and archived', span, n !== null ? `${whole(n)} ads` : ''].filter(Boolean).join(', ');
  }
  function refresh() { if (data) rescale(); syncBar(); draw(); legend(); render(); address(); force(); }

  // ---------- the panel
  const panel = el('aside', 'card hm-panel'), head = el('header', 'hm-head'), fixed = el('div', 'hm-fixed'), body = el('div', 'hm-body'), tip = el('div', 'hm-tip');
  panel.setAttribute('aria-label', 'Statistics');
  panel.inert = true;
  tip.setAttribute('role', 'status');
  panel.append(head, fixed, body, tip);
  document.body.append(panel);
  let shown = '';
  function open(view) {
    if (view !== st.view && document.getElementById('studio')?.classList.contains('open')) document.querySelector('#studio .st-close')?.click();
    const first = !st.view;
    if (view !== 'hood') { st.hood = null; st.block = null; }
    st.view = view; st.only = null; overB = null;
    panel.inert = false;
    panel.classList.add('open'); document.body.classList.add('homes-panel');
    if (first) panel.classList.remove('full');
    refresh(); states(); measure();
    if (first && small()) head.scrollTop = 0;
  }
  function closePanel() {
    if (!st.view) return;
    const within = panel.contains(document.activeElement);
    st.view = ''; st.hood = null; st.block = null; st.back = ''; st.only = null; overB = null; shown = '';
    panel.inert = true; panel.classList.remove('open', 'full', 'low'); panel.style.height = ''; document.body.classList.remove('homes-panel');
    refresh(); states();
    if (within) button.focus({ preventScroll: true });
  }
  function openHood(h, fly) {
    if (st.hood !== h) st.listAll = false;
    st.hood = h; st.block = null; panel.classList.remove('low');
    open('hood'); loadBuildings();
    if (fly) flyHood(h);
    loadAds(h.id).then(() => { if (st.hood === h && st.view === 'hood') render(); });
  }
  function openBlock(b, fly) {
    const h = data.byId.get(String(b.hood));
    if (!h) return;
    if (small() && (!st.view || panel.classList.contains('low'))) panel.classList.add('low');
    st.hood = h; st.block = b;
    open('hood');
    if (fly) flyBlock(b);
    loadAds(h.id).then(() => { if (st.block === b && st.view === 'hood') render(); });
  }
  const measure = () => document.documentElement.style.setProperty('--hm-h', `${st.view && small() ? panel.offsetHeight : 0}px`);

  function render() {
    if (!st.view || !data) return;
    const what = [st.view, st.hood?.id, st.block?.id].join('|'), same = what === shown, y = same ? body.scrollTop : 0, key = document.activeElement?.dataset?.key;
    shown = what;
    tip.classList.remove('on');
    body.replaceChildren(); head.replaceChildren(); fixed.replaceChildren();
    try { (st.view === 'rank' ? rankView : st.view === 'compare' ? compareView : st.view === 'city' ? cityView2 : hoodView)(); } catch (e) { console.warn('homes', e); }
    body.scrollTop = y;
    if (key && same) panel.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }
  function title(name, sub, back) {
    const words = el('div', 'hm-title');
    words.append(el('h2', '', name));
    if (sub) words.append(el('p', '', sub));
    if (back) { const b = press('hm-round', '', back, 'Back'); b.innerHTML = svg('back'); head.append(b); }
    const x = press('hm-round', '', closePanel, 'Close');
    x.innerHTML = svg('close');
    head.append(words, x);
  }
  function part(name, extra) {
    const s = el('section', 'hm-part'), h = el('div', 'hm-h');
    h.append(el('h3', '', name));
    if (extra) h.append(el('span', '', extra));
    s.append(h); body.append(s);
    return s;
  }

  // the numbers of what is open, for the chosen kind and rooms
  function current(h, b) {
    const list = adsOf.get(h.id), r = rooms();
    if (b) {
      const ads = Array.isArray(list) ? list.filter((a) => a.block === b.id && a.kind === st.kind && (r === '0' || a.rooms === r)) : [];
      const own = statsOf(ads, 3), file = r === '0' ? b[st.kind] : roomsOf.get(`${b.id}|${st.kind}|${r}`);
      return own || file ? { ...(own || {}), ...(file || {}) } : null;
    }
    const s = h[st.kind];
    if (r === '0') return s || null;
    if (Array.isArray(list)) return statsOf(list.filter((a) => a.kind === st.kind && a.rooms === r)) || null;
    return s?.rooms?.[r] || null;
  }

  function extra(make) { try { const e = make(); return e instanceof Node ? e : null; } catch (e) { console.warn('homes-cards', e); return null; } }
  function cityView2() {                       // the whole city
    const s = data.city?.[st.kind], r = rooms(), v = r === '0' ? s : s?.rooms?.[r];
    title('Ulaanbaatar', `${whole(data.hoods.filter((h) => value(h, 'm', st.kind, '0') !== null).length)} neighbourhoods with a price`);
    const hero = el('div', 'hm-hero'), line = el('div', 'hm-hero-line'), big = el('strong'), unit = el('span', '', st.kind === 'rent' ? 'per m² a month' : 'per m²');
    if (num(v?.m) !== null) big.append(short(v.m, true), el('small', '', ' ₮')); else big.textContent = '–';
    if (r !== '0') unit.prepend(el('b', '', roomWord(r)));
    line.append(big, unit); hero.append(line);
    const facts = el('dl', 'hm-facts');
    for (const [label, text] of [[st.kind === 'rent' ? 'Rent' : 'Flat', show(v?.price, 'price')], ['Size', show(v?.size, 'size')], ['Ads', show(v?.n, 'n')], ['Live now', show(v?.live, 'n')]]) { const d = el('div'); d.append(el('dt', '', label), el('dd', text === '–' ? 'none' : '', text)); facts.append(d); }
    const more = cards?.cityExtras && extra(() => cards.cityExtras(ctx()));
    if (more) body.append(more); else body.append(hero, facts);
    if (s?.rooms) roomBars(s.rooms);
    if (s?.months?.length > 1) part('Months', 'price per m² and number of ads').append(monthChart(s.months));
    body.append(el('p', 'hm-foot', 'Asking prices from ads, not sale prices.'));
  }

  function hoodView() {
    const h = st.hood, b = st.block, r = rooms(), s = current(h, b), all = b ? current(h) : null;
    const city = r === '0' ? num(data.city?.[st.kind]?.m) : num(data.city?.[st.kind]?.rooms?.[r]?.m);
    const back = b ? () => { openHood(h); } : st.back ? () => { const v = st.back; st.back = ''; st.hood = null; open(v); } : null;
    title(b ? blockName(b) : nameOf(h), b ? nameOf(h) : subOf(h), back);

    if (b) {
      if (small()) { const more = press('hm-more', 'More', () => { panel.classList.remove('low'); setTimeout(measure, 320); }); head.insertBefore(more, head.lastChild); }
      const card = cards?.buildingCard && extra(() => cards.buildingCard(ctx(), asB(b)));
      if (card) { body.append(card); return; }
    }
    // the one big number
    const hero = el('div', 'hm-hero'), big = el('strong');
    if (num(s?.m) !== null) { big.append((s.cls === 2 ? '≈' : '') + short(s.m, s.cls !== 2), el('small', '', ' ₮')); } else big.textContent = '–';
    const line = el('div', 'hm-hero-line'), unit = el('span', '', st.kind === 'rent' ? 'per m² a month' : 'per m²');
    if (r !== '0') unit.prepend(el('b', '', roomWord(r)));
    line.append(big, unit); hero.append(line);
    if (num(s?.m) !== null && city) {
      const d = (s.m / city - 1) * 100, p = el('p', 'hm-delta');
      if (Math.abs(d) < 1) p.textContent = 'Same as the city';
      else { p.append(sign(d > 0 ? 'up' : 'down'), el('b', '', `${Math.abs(d).toFixed(0)}%`), el('span', '', `${d > 0 ? 'over' : 'under'} the city, ${show(city, 'm')}`)); }
      hero.append(p);
    } else if (num(s?.m) === null) {
      hero.append(el('p', 'hm-delta', `Fewer than ${b ? 3 : 5} ads to ${st.kind === 'rent' ? 'rent' : 'buy'} here`));
      const other = st.kind === 'rent' ? 'sale' : 'rent';
      if (num((b || h)[other]?.m) !== null) { const c = press('hm-wide on', other === 'rent' ? 'Show rents' : 'Show prices to buy', () => { st.kind = other; st.rooms = '0'; refresh(); }); hero.append(c); }
    }
    body.append(hero);

    if (!b) {
      const row = el('div', 'hm-two'), has = st.pins.includes(h);
      const pin = press(`hm-wide${has ? ' on' : ''}`, '', () => {
        if (st.pins.includes(h)) st.pins = st.pins.filter((x) => x !== h);
        else if (st.pins.length >= 4) { app.toast('Four are enough to compare'); return; } else st.pins.push(h);
        refresh();
      });
      pin.dataset.key = 'pin'; pin.setAttribute('aria-pressed', String(has));
      pin.append(sign(has ? 'check' : 'plus'), el('span', '', has ? 'In comparison' : 'Compare'));
      const link = press('hm-wide', '', copyLink);
      link.append(sign('link'), el('span', '', 'Copy link'));
      row.append(pin, link); body.append(row);
    }

    const facts = el('dl', 'hm-facts');
    const span = (v, f = String) => (Array.isArray(v) && num(v[0]) !== null ? (v[0] === v[1] || num(v[1]) === null ? f(v[0]) : `${f(v[0])}–${f(v[1])}`) : '–');
    const fact = (label, text) => { const d = el('div'); d.append(el('dt', '', label), el('dd', text === '–' ? 'none' : '', text)); facts.append(d); };
    fact(st.kind === 'rent' ? 'Rent' : 'Flat', show(s?.price, 'price'));
    fact('Size', show(s?.size, 'size'));
    fact('Ads', show(s?.n, 'n'));
    fact('Live now', show(s?.live, 'n'));
    if (b) { fact('Floors', b.floors ? String(b.floors) : '–'); fact('Built', b.year ? String(b.year) : '–'); fact('Number', clean(b.nr) || '–'); fact('Yield', sure(b.sale) && sure(b.rent) && b.sale.m ? show((b.rent.m * 1200) / b.sale.m, 'yield') : '–'); }
    else { fact('Buildings', show(value(h, 'buildings'), 'buildings')); fact('Yield', show(h.yield, 'yield')); fact('Floors', span(h.levels)); fact('Built', span(h.year)); }
    body.append(facts);

    if (num(s?.p25) !== null && num(s?.p75) !== null) part('Price range per m²', 'middle half of the ads').append(rangeChart([{ s }], city));

    const byRooms = (b ? s : h[st.kind])?.rooms;
    if (byRooms && Object.keys(byRooms).length) roomBars(byRooms);
    if (s?.months?.filter((m) => m[1]).length > 1) {
      const c = r === '0' && !b ? num(s.change) : null;
      part('Months', c === null ? 'price per m² and number of ads' : `${signed(c)} from first to last full month`).append(monthChart(s.months));
    }
    const more = !b && cards?.hoodExtras && extra(() => cards.hoodExtras(ctx(), h));
    if (more) body.append(more); else if (!b && h.blocks.length) blockList(h);
    cloud(h, b);
    if (!b) body.append(el('p', 'hm-foot', `${h.buildings ? `${whole(h.buildings)} buildings. ` : ''}Asking prices from ads, not sale prices.`));
  }

  // quarter to three quarters as a bar, the median as a tick, the city as a dashed line; all neighbourhoods share one axis
  function rangeChart(rows, city) {
    const W = body.clientWidth - 40, one = rows.length === 1, step = one ? 0 : 44, H = one ? 74 : 26 + rows.length * step;
    const ends = data.hoods.map((h) => h[st.kind]).filter((s) => num(s?.p25) !== null && num(s?.p75) !== null);
    const lo = Math.min(quantile(ends.map((s) => s.p25).sort(asc), 0.04) ?? Infinity, ...rows.map((r) => r.s?.p25 ?? Infinity)), hi = Math.max(quantile(ends.map((s) => s.p75).sort(asc), 0.96) ?? 0, ...rows.map((r) => r.s?.p75 ?? 0));
    const x = (v) => 6 + ((clamp(v, lo, hi) - lo) / (hi - lo || 1)) * (W - 12);
    const g = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', class: 'hm-chart' });
    g.setAttribute('aria-label', rows.map((r) => `${r.name ? r.name + ': ' : ''}a quarter of the ads is under ${show(r.s?.p25, 'm')}, half under ${show(r.s?.m, 'm')}, three quarters under ${show(r.s?.p75, 'm')} per square metre`).join('. ') + (city ? `. City ${show(city, 'm')}` : ''));
    rows.forEach((r, i) => {
      const y = one ? 26 : 40 + i * step, s = r.s;
      if (r.name) g.append(sv('text', { x: 0, y: y - 8, class: 't' }, r.name));
      g.append(sv('rect', { x: 0, y, width: W, height: 12, rx: 6, class: 'track' }));
      if (num(s?.p25) === null) return;
      const a = x(s.p25), b = x(s.p75), m = x(s.m);
      g.append(sv('rect', { x: a, y, width: Math.max(6, b - a), height: 12, rx: 4, class: 'fill' }), sv('rect', { x: m - 4, y: y - 5, width: 8, height: 22, rx: 4, class: 'gap' }), sv('rect', { x: m - 2, y: y - 4, width: 4, height: 20, rx: 2, class: 'tick' }));
      if (!one && city) g.append(sv('line', { x1: x(city), x2: x(city), y1: y - 5, y2: y + 17, class: 'city' }));
      if (!one) { g.append(sv('text', { x: W, y: y - 8, class: 'v', 'text-anchor': 'end' }, `${show(s.p25, 'm', false)} – ${show(s.p75, 'm', false)}`)); return; }
      const tight = b - a < 70, put = (at, v, anchor) => g.append(sv('text', { x: clamp(at, anchor === 'start' ? 0 : anchor === 'end' ? 44 : 20, W - (anchor === 'end' ? 0 : anchor === 'start' ? 44 : 20)), y: y + 34, 'text-anchor': anchor, class: 'v' }, show(v, 'm')));
      put(tight ? (a + b) / 2 - 8 : a, s.p25, tight ? 'end' : 'middle'); put(tight ? (a + b) / 2 + 8 : b, s.p75, tight ? 'start' : 'middle');
    });
    if (city) {
      const c = x(city), t = sv('text', { x: clamp(c, 40, W - 40), y: 11, 'text-anchor': 'middle', class: 't' }, `City ${show(city, 'm')}`);
      g.append(t);
      if (one) g.append(sv('line', { x1: c, x2: c, y1: 16, y2: 46, class: 'city' }));
    }
    return g;
  }

  function roomBars(list) {
    const by = st.by === 'price' ? 'price' : 'm', s = part(by === 'price' ? 'Whole flat by rooms' : 'Price per m² by rooms'), top = Math.max(...Object.values(list).map((r) => num(r?.[by]) || 0));
    for (const r of ['1', '2', '3', '4']) {
      const v = list[r], on = rooms() === r, row = press(`hm-bar-row${on ? ' on' : ''}`, '', () => { if (free()) st.by = 'm'; st.rooms = on ? '0' : r; nearAds(); refresh(); });
      row.dataset.key = `room${r}`; row.setAttribute('aria-pressed', String(on));
      const track = el('span', 'hm-track'), fill = el('i');
      fill.style.width = `${top && v ? clamp(((num(v[by]) || 0) / top) * 100, 0, 100) : 0}%`;
      track.append(fill);
      row.append(el('span', 'hm-l', roomWord(r)), track, el('b', '', show(v?.[by], by, false)), el('small', '', v ? `${whole(v.n)} ads` : '–'));
      row.disabled = !v && !on;
      if (v) row.title = `${roomWord(r)}: ${show(v.m, 'm')} per m², ${show(v.price, 'price')}, ${show(v.size, 'size')}, ${whole(v.n)} ads`;
      s.append(row);
    }
  }

  // the price as a line, the number of ads as columns below: two pictures over one row of months
  function monthChart(months) {
    const W = body.clientWidth - 40, H = 168, n = months.length, w = W / n, at = (i) => w * (i + 0.5);
    const v = months.map((m) => num(m[2])).filter((x) => x !== null), lo = Math.min(...v), hi = Math.max(...v), most = Math.max(...months.map((m) => m[1] || 0)) || 1;
    const spread = Math.max(hi - lo, hi * 0.06), midv = (hi + lo) / 2, y = (p) => 50 - ((p - midv) / spread) * 44;
    const g = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'hm-chart', role: 'group', 'aria-label': 'Median price per square metre and number of ads by month' });
    const cross = sv('line', { x1: 0, x2: 0, y1: 4, y2: 140, class: 'cross' });
    g.append(sv('line', { x1: 0, x2: W, y1: 142.5, y2: 142.5, class: 'axis' }), cross);
    const day = Number(String(data.to).slice(8, 10)), part = n > 1 && day > 0 && day < 25 && months[n - 1][0] === String(data.to).slice(0, 7);   // the last month has only begun
    let d = '', pen = false;
    (part ? months.slice(0, -1) : months).forEach((m, i) => { const p = num(m[2]); if (p === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${at(i).toFixed(1)} ${y(p).toFixed(1)}`; pen = true; });
    months.forEach((m, i) => {
      const h = Math.max(m[1] ? 2 : 0, ((m[1] || 0) / most) * 28), c = Math.min(10, w * 0.4);
      g.append(sv('path', { d: `M${at(i) - c / 2} 142V${142 - h + Math.min(3, h)}q0 -${Math.min(3, h)} ${Math.min(3, h)} -${Math.min(3, h)}h${c - 2 * Math.min(3, h)}q${Math.min(3, h)} 0 ${Math.min(3, h)} ${Math.min(3, h)}V142Z`, class: 'col' }));
      g.append(sv('text', { x: at(i), y: 160, 'text-anchor': 'middle', class: 't' }, part && i === n - 1 ? `${monthName(m[0])} 1–${day}` : monthName(m[0])));
    });
    g.append(sv('path', { d, class: 'line' }));
    if (part && num(months[n - 1][2]) !== null && num(months[n - 2][2]) !== null) g.append(sv('path', { d: `M${at(n - 2)} ${y(months[n - 2][2])}L${at(n - 1)} ${y(months[n - 1][2])}`, class: 'line begun' }));
    const real = months.map((m, i) => [i, num(m[2])]).filter((m) => m[1] !== null), dots = [];
    real.forEach(([i, p], k) => {
      const last = k === real.length - 1, dot = sv('circle', { cx: at(i), cy: y(p), r: last ? 5 : 4, class: last ? 'dot last' : 'dot' });
      dots[i] = dot; g.append(dot);
      if (last || !k) g.append(sv('text', { x: at(i), y: y(p) - 12 < 10 ? y(p) + 22 : y(p) - 12, 'text-anchor': 'middle', class: last ? 'v strong' : 'v' }, short(p, true)));
    });
    months.forEach((m, i) => {
      const z = sv('rect', { x: w * i, y: 0, width: w, height: H, class: 'hit', tabindex: 0, role: 'img', 'aria-label': `${monthName(m[0], true)}: ${num(m[2]) === null ? 'too few ads for a price' : show(m[2], 'm') + ' per square metre'}, ${whole(m[1] || 0)} ads` });
      const on = () => { cross.setAttribute('x1', at(i)); cross.setAttribute('x2', at(i)); cross.classList.add('on'); dots[i]?.classList.add('over'); say(g, at(i), num(m[2]) === null ? 40 : y(m[2]), num(m[2]) === null ? '–' : `${short(m[2], true)} ₮`, `${monthName(m[0], true)}, ${whole(m[1] || 0)} ads`); };
      const off = () => { cross.classList.remove('on'); dots[i]?.classList.remove('over'); tip.classList.remove('on'); };
      z.onpointerenter = on; z.onpointerleave = off; z.onfocus = on; z.onblur = off;
      g.append(z);
    });
    return g;
  }
  function say(over, x, y, big, small) {       // the one tooltip of the panel
    const a = over.getBoundingClientRect(), p = panel.getBoundingClientRect();
    tip.replaceChildren(el('b', '', big), el('span', '', small));
    tip.classList.add('on');
    const w = tip.offsetWidth, h = tip.offsetHeight, left = a.left - p.left + x;
    let up = a.top - p.top + y - h - 14;
    if (up < head.offsetHeight + fixed.offsetHeight) up = a.top - p.top + y + 16;
    tip.style.transform = `translate(${Math.round(clamp(left - w / 2, 8, p.width - w - 10))}px, ${Math.round(up)}px)`;
  }

  function blockList(h) {
    const by = st.by === 'price' ? 'price' : 'm', r = rooms(), pick = (b) => (r === '0' ? b[st.kind] : roomsOf.get(`${b.id}|${st.kind}|${r}`));
    const list = h.blocks.filter((b) => sure(b[st.kind])).map((b) => [b, pick(b)]).filter((x) => num(x[1]?.[by]) !== null).sort((a, b) => (b[1][by] - a[1][by]) * (st.listDown ? 1 : -1));
    if (!list.length) return;
    const s = part(`Buildings`, ''), top = Math.max(...list.map((x) => x[1][by]));
    const turn = press('hm-turn', '', () => { st.listDown = !st.listDown; render(); });
    turn.dataset.key = 'turn'; turn.append(el('span', '', st.listDown ? 'Dearest first' : 'Cheapest first'), sign(st.listDown ? 'down' : 'up'));
    s.firstChild.append(turn);
    const few = 6;
    for (const [b, v] of st.listAll ? list : list.slice(0, few)) {
      const row = press('hm-item', '', () => openBlock(b, true)), words = el('span', 'hm-words');
      words.append(el('b', '', blockName(b)), el('small', '', [b.floors ? `${b.floors} ${b.floors === 1 ? 'floor' : 'floors'}` : '', b.year ? String(b.year) : '', `${whole(v.n)} ads`].filter(Boolean).join(' · ')));
      row.append(words, meter(v[by] / top, h.colour || ''), el('b', 'hm-v', show(v[by], by, false)));
      s.append(row);
    }
    if (list.length > few) { const more = press('hm-wide', st.listAll ? 'Show fewer' : `Show all ${list.length}`, () => { st.listAll = !st.listAll; render(); }); more.dataset.key = 'more'; s.append(more); }
  }
  function meter(share, colour) {
    const t = el('span', 'hm-track'), i = el('i');
    i.style.width = `${clamp(share * 100, 1.5, 100)}%`;
    if (colour) i.style.background = colour;
    t.append(i);
    return t;
  }

  // every ad as a dot: size against price, live ones bright; the dashed line is the city's median
  function cloud(h, b) {
    const list = adsOf.get(h.id), r = rooms();
    if (list === false) { part('All ads').append(el('p', 'hm-none', 'The single ads are not reachable right now')); return; }
    if (!list) { part('All ads').append(el('div', 'hm-wait')); return; }
    const ads = list.filter((a) => a.kind === st.kind && a.size && (r === '0' || a.rooms === r) && (!b || a.block === b.id)).sort((x, y) => x.size - y.size || x.price - y.price);
    if (!ads.length) return;
    const live = ads.filter((a) => a.live).length, s = part(ads.length === 1 ? 'The ad' : `All ${whole(ads.length)} ads`, '');
    const W = body.clientWidth - 40, H = 260, ratio = Math.min(3, devicePixelRatio || 1), L = 0, B = 24, T = 20;
    const c = el('canvas', 'hm-cloud'), box = el('div', 'hm-cloud-box'), g = c.getContext('2d');
    c.width = W * ratio; c.height = H * ratio; c.style.width = `${W}px`; c.style.height = `${H}px`;
    c.tabIndex = 0; c.setAttribute('role', 'img');
    c.setAttribute('aria-label', `${whole(ads.length)} ads by size and price, ${whole(live)} of them live. Arrow keys go from ad to ad.`);
    const limit = (v) => { const a = v.sort(asc), q = quantile(a, 0.98) * 1.12; return Math.min(a[a.length - 1] * 1.04, Math.max(q, quantile(a, 0.5) * 1.6)); };
    const X = limit(ads.map((a) => a.size)), Y = limit(ads.map((a) => a.price)), low = Math.max(0, ads[0].size * 0.8 - 4);
    const x = (v) => L + ((v - low) / (X - low)) * (W - L - 6), y = (v) => H - B - (v / Y) * (H - B - T);
    const inView = ads.filter((a) => a.size <= X && a.price <= Y), lost = ads.length - inView.length;
    const ticks = (max, n, from = 0) => { const raw = (max - from) / n, p = 10 ** Math.floor(Math.log10(raw)), one = [1, 2, 5, 10].map((k) => k * p).find((k) => k >= raw), out = []; for (let v = Math.ceil(from / one) * one; v <= max; v += one) out.push(v); return out; };
    const city = r === '0' ? num(data.city?.[st.kind]?.m) : num(data.city?.[st.kind]?.rooms?.[r]?.m);
    let at = -1;
    const paint = () => {
      const p = app.palette;
      g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, W, H);
      g.font = '500 11px Inter, system-ui, sans-serif'; g.lineWidth = 1; g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--line'); g.fillStyle = p.soft;
      g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      for (const v of ticks(Y, 4)) { const h = Math.round(y(v)) + 0.5; g.beginPath(); g.moveTo(0, h); g.lineTo(W, h); g.stroke(); if (v) g.fillText(`${show(v, 'price')}`, 0, h - 4); }
      const across = ticks(X, 5, low);
      across.forEach((v, i) => { const t = `${v}${i === across.length - 1 ? ' m²' : ''}`, w = g.measureText(t).width; g.fillText(t, clamp(x(v) - w / 2, 0, W - w), H - 6); });
      if (city) {
        const end = Math.min(X, Y / city);
        g.setLineDash([6, 4]); g.lineWidth = 1.5; g.strokeStyle = p.soft; g.beginPath(); g.moveTo(x(low), y(low * city)); g.lineTo(x(end), y(end * city)); g.stroke(); g.setLineDash([]);
      }
      for (const bright of [false, true]) {
        g.fillStyle = bright ? p.accent2 : p.dark === false ? fade(mix(p.soft, p.bg, 0.1), 0.34) : fade(p.soft, 0.34);
        for (const a of inView) if (a.live === bright) { g.beginPath(); g.arc(x(a.size), y(a.price), bright ? 3 : 2.75, 0, 7); g.fill(); }
      }
      if (at >= 0) { const a = inView[at]; g.beginPath(); g.arc(x(a.size), y(a.price), 6, 0, 7); g.fillStyle = a.live ? p.accent2 : p.soft; g.fill(); g.lineWidth = 2; g.strokeStyle = p.text; g.stroke(); }
    };
    const pick = (i) => {
      at = i; paint();
      if (i < 0) { tip.classList.remove('on'); return; }
      const a = inView[i];
      say(c, x(a.size), y(a.price), `${a.price < 10 ? short(a.price, true) : short(a.price)} ₮`, [a.real ? (a.real === 1 ? '1 room' : `${a.real} rooms`) : '', `${a.size} m²`, a.month ? monthName(a.month, true) : '', a.live ? 'live' : 'archived'].filter(Boolean).join(', '));
    };
    const near = (e) => { const o = c.getBoundingClientRect(), px = e.clientX - o.left, py = e.clientY - o.top; let best = 26, i = -1; inView.forEach((a, k) => { const d = Math.hypot(x(a.size) - px, y(a.price) - py); if (d < best) { best = d; i = k; } }); if (i !== at) pick(i); };
    c.onpointermove = near; c.onpointerdown = near; c.onpointerleave = (e) => { if (e.pointerType === 'mouse') pick(-1); }; c.onblur = () => pick(-1);
    c.onkeydown = (e) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!by || !inView.length) return; e.preventDefault(); pick((at + by + inView.length) % inView.length); };
    paint();
    const key = el('p', 'hm-key'), a1 = el('span', 'live', `${whole(live)} live`), a2 = el('span', '', `${whole(ads.length - live)} archived`);
    key.append(a1, a2);
    if (city) key.append(el('span', 'dash', 'City median'));
    s.firstChild.append(el('span', '', `size and price${lost ? `, ${lost} larger not shown` : ''}`));
    box.append(c); s.append(key, box);
  }

  // ---------- ranking
  function rankView() {
    const by = st.sort, list = data.hoods.map((h) => [h, value(h, by)]).filter((x) => x[1] !== null).sort((a, b) => (b[1] - a[1]) * (st.down ? 1 : -1) || a[0].at - b[0].at);
    title('Ranking', `${whole(list.length)} neighbourhoods, ${st.kind === 'rent' ? 'rent' : 'buy'}${st.rooms !== '0' && !['change', 'yield', 'days', 'buildings'].includes(by) ? `, ${roomWord(st.rooms)}` : ''}`);
    const tools = el('div', 'hm-tools'), wrap = el('label', 'hm-select'), sel = el('select');
    sel.setAttribute('aria-label', 'Sort by'); sel.dataset.key = 'sort';
    for (const k in SORTS) { const o = el('option', '', SORTS[k]); o.value = k; o.selected = k === by; sel.append(o); }
    sel.onchange = () => { st.sort = sel.value; if (sel.value in BY) { st.by = sel.value; nearAds(); } refresh(); };
    wrap.append(sel, sign('down'));
    const turn = press('hm-wide', '', () => { st.down = !st.down; render(); });
    turn.dataset.key = 'way'; turn.append(sign(st.down ? 'down' : 'up'), el('span', '', st.down ? 'Highest' : 'Lowest'));
    tools.append(wrap, turn); fixed.append(tools);
    const top = Math.max(...list.map((x) => Math.abs(x[1])), 0) || 1, ol = el('ol', 'hm-rank');
    list.forEach(([h, v], i) => {
      const li = el('li'), row = press('hm-item', '', () => { st.back = 'rank'; openHood(h, true); }), words = el('span', 'hm-words');
      row.dataset.key = `r${h.id}`;
      words.append(el('b', '', nameOf(h)), el('small', '', subOf(h)));
      row.append(el('span', 'hm-no', String(i + 1)), words, meter(Math.abs(v) / top, by === st.by ? colourOf(v) : ''), el('b', 'hm-v', show(v, by, false)));
      li.append(row); ol.append(li);
    });
    body.append(ol);
    if (!list.length) body.append(el('p', 'hm-none', 'No numbers for this choice'));
  }

  // ---------- comparison
  function compareView() {
    title('Compare', st.pins.length ? `${st.kind === 'rent' ? 'Rent' : 'Buy'}, ${st.rooms === '0' ? 'all rooms' : roomWord(st.rooms)}` : 'Up to four neighbourhoods');
    const n = st.pins.length, grid = el('div', 'hm-cols');
    const add = (h) => { st.pins.push(h); refresh(); };
    grid.style.setProperty('--n', Math.max(2, n));
    for (const h of st.pins) {
      const c = el('div', 'hm-col'), name = press('hm-name', nameOf(h), () => { st.back = 'compare'; openHood(h, true); }), x = press('hm-del', '', () => { st.pins = st.pins.filter((p) => p !== h); refresh(); }, `Remove ${nameOf(h)}`);
      x.innerHTML = svg('close'); c.append(name, x); grid.append(c);
    }
    if (n) fixed.append(grid);
    if (n) {
      const table = el('div', 'hm-table');
      table.style.setProperty('--n', Math.max(2, n));
      const line = (label, by, get) => {
        const v = st.pins.map(get), top = Math.max(...v.map((x) => Math.abs(num(x) || 0))) || 1;
        if (v.every((x) => num(x) === null)) return;
        table.append(el('h4', '', label));
        st.pins.forEach((h, i) => { const c = el('div', 'hm-cell'); c.setAttribute('aria-label', `${nameOf(h)}, ${label}: ${show(v[i], by)}`); c.append(el('b', num(v[i]) === null ? 'none' : '', show(v[i], by, false)), meter(num(v[i]) === null ? 0 : Math.abs(v[i]) / top, '')); table.append(c); });
        for (let i = n; i < 2; i++) table.append(el('div'));
      };
      const s = part('Numbers', '₮, median of the ads');
      line('Per m²', 'm', (h) => value(h, 'm')); line(st.kind === 'rent' ? 'Rent a month' : 'Whole flat', 'price', (h) => value(h, 'price')); line('Size', 'size', (h) => value(h, 'size'));
      line('Change', 'change', (h) => value(h, 'change')); line('Yield a year', 'yield', (h) => value(h, 'yield')); line('Ads', 'n', (h) => value(h, 'n'));
      s.append(table);
      const rows = st.pins.map((h) => ({ name: nameOf(h), s: h[st.kind] })).filter((r) => num(r.s?.p25) !== null);
      if (rows.length > 1) part('Price range per m²', 'middle half, all rooms').append(rangeChart(rows, num(data.city?.[st.kind]?.m)));
      const lines = st.pins.map((h) => (h[st.kind]?.months || []).map((m) => num(m[2]))), known = lines.flat().filter((x) => x !== null);
      if (known.length > 1) {
        const lo = Math.min(...known), hi = Math.max(...known), names = st.pins.map((h) => h[st.kind]?.months || []).sort((a, b) => b.length - a.length)[0], row = el('div', 'hm-table'), w = (body.clientWidth - 40 - 12 * (Math.max(2, n) - 1)) / Math.max(2, n);
        row.style.setProperty('--n', Math.max(2, n));
        lines.forEach((v, i) => {
          const g = sv('svg', { width: w, height: 58, viewBox: `0 0 ${w} 58`, class: 'hm-chart', role: 'img', 'aria-label': `${nameOf(st.pins[i])}: ${v.map((x) => show(x, 'm')).join(', ')}` });
          const at = (k) => [5 + (k / Math.max(1, v.length - 1)) * (w - 10), 50 - ((v[k] - lo) / (hi - lo || 1)) * 42];
          let d = '', pen = false, last = -1;
          v.forEach((x, k) => { if (x === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${at(k).map((q) => q.toFixed(1)).join(' ')}`; pen = true; last = k; });
          g.append(sv('path', { d, class: 'line' }));
          if (last >= 0) g.append(sv('circle', { cx: at(last)[0], cy: at(last)[1], r: 4, class: 'dot' }));
          row.append(g);
        });
        part('Per m² by months', names.length ? `${monthName(names[0][0])} to ${monthName(names[names.length - 1][0])}, one scale` : '').append(row);
      }
      const t2 = el('div', 'hm-table');
      t2.style.setProperty('--n', Math.max(2, n));
      const s2 = part('Per m² by rooms', '');
      for (const r of ['1', '2', '3', '4']) {
        const v = st.pins.map((h) => value(h, 'm', st.kind, r)), top = Math.max(...v.map((x) => num(x) || 0)) || 1;
        t2.append(el('h4', '', roomWord(r)));
        v.forEach((x) => { const c = el('div', 'hm-cell'); c.append(el('b', num(x) === null ? 'none' : '', show(x, 'm', false)), meter((num(x) || 0) / top, '')); t2.append(c); });
        for (let i = n; i < 2; i++) t2.append(el('div'));
      }
      s2.append(t2);
    }
    if (n < 4) {
      const s = part(n ? 'Add another' : 'Start with', ''), chips = el('div', 'hm-chips');
      const ideas = data.hoods.filter((h) => !st.pins.includes(h) && value(h, 'm', st.kind, '0') !== null).sort((a, b) => (value(b, 'n', st.kind, '0') || 0) - (value(a, 'n', st.kind, '0') || 0)).slice(0, 8);
      for (const h of ideas) { const c = press('hm-chip', '', () => add(h)); c.append(sign('plus'), el('span', '', nameOf(h))); chips.append(c); }
      s.append(chips, el('p', 'hm-foot', 'Or open any neighbourhood on the map and choose Compare.'));
    }
  }

  // ---------- the sheet on a phone: pull it up, down or away
  let pull = null;
  head.addEventListener('pointerdown', (e) => {
    if (!small() || e.target.closest('button')) return;
    pull = { y: e.clientY, h: panel.offsetHeight, t: performance.now(), moved: false };
    head.setPointerCapture(e.pointerId); panel.style.transition = 'none';
  });
  head.addEventListener('pointermove', (e) => {
    if (!pull) return;
    if (Math.abs(e.clientY - pull.y) > 4) pull.moved = true;
    panel.style.height = `${clamp(pull.h + pull.y - e.clientY, 60, innerHeight * 0.92)}px`;
  });
  const drop = (e) => {
    if (!pull) return;
    const go = e.clientY - pull.y, fast = Math.abs(go) / Math.max(1, performance.now() - pull.t) > 0.5, was = panel.classList.contains('full'), h = panel.offsetHeight / innerHeight;
    panel.style.transition = ''; panel.style.height = '';
    if (panel.classList.contains('low')) { if (go > 40) { pull = null; closePanel(); return; } if (go < -10 || !pull.moved) panel.classList.remove('low'); }
    else if (!pull.moved && e.type === 'pointerup') panel.classList.toggle('full');
    else if (go > 0 && (h < 0.32 || (fast && !was))) { pull = null; closePanel(); return; }
    else panel.classList.toggle('full', fast ? go < 0 : h > 0.7);
    pull = null; setTimeout(measure, 320);
  };
  head.addEventListener('pointerup', drop); head.addEventListener('pointercancel', drop);

  // ---------- neighbourhoods as the first answers under the search field
  const host = document.getElementById('search'), input = host?.querySelector('input'), find = el('div', 'hm-find card');
  let answers = [], mark = -1;
  find.hidden = true;
  if (input) {
    (host.querySelector('.tv-list') || host.lastElementChild).before(find);
    const look = () => {
      if (!st.on || !data) { find.hidden = true; return; }
      const q = skeleton(input.value), n = (h) => (num(h.sale?.n) || 0) + (num(h.rent?.n) || 0);
      const rank = (h) => { let best = 9; for (const t of h.find) { const s = t === q ? 0 : t.startsWith(q) ? 1 : t.includes(` ${q}`) ? 2 : t.replace(/ /g, '').includes(q.replace(/ /g, '')) ? 3 : 9; if (s < best) best = s; } return best; };
      answers = data.hoods.map((h) => [h, q ? rank(h) : 3]).filter((x) => x[1] < 9).sort((a, b) => a[1] - b[1] || n(b[0]) - n(a[0])).slice(0, 5).map((x) => x[0]);
      mark = -1;
      find.replaceChildren(el('h3', '', 'Neighbourhoods'), ...answers.map((h) => {
        const b = press('', '', () => take(h)), t = el('span');
        b.tabIndex = -1;
        t.append(el('b', '', nameOf(h)), el('small', '', subOf(h)));
        b.append(t, el('em', '', show(value(h, 'm', st.kind, '0'), 'm')));
        return b;
      }));
      find.hidden = !answers.length;
    };
    const take = (h) => {
      input.value = ''; input.dispatchEvent(new Event('input')); find.hidden = true; input.blur();
      st.back = ''; openHood(h, true);
    };
    const point = (i) => { mark = i; [...find.querySelectorAll('button')].forEach((b, k) => b.classList.toggle('on', k === i)); };
    input.addEventListener('input', look); input.addEventListener('focus', look);
    document.addEventListener('pointerdown', (e) => { if (!host.contains(e.target)) find.hidden = true; });
    host.addEventListener('keydown', (e) => {
      if (find.hidden) return;
      const stop = () => { e.preventDefault(); e.stopPropagation(); };
      const theirs = host.querySelector('.tv-list button.on');
      if (e.key === 'Escape') find.hidden = true;
      else if (e.key === 'ArrowDown' && !theirs && mark < answers.length - 1) { stop(); point(mark + 1); }
      else if (e.key === 'ArrowDown' && !theirs) point(-1);
      else if (e.key === 'ArrowUp' && mark >= 0) { stop(); point(mark - 1); }
      else if (e.key === 'Enter' && !theirs) { stop(); take(answers[Math.max(0, mark)]); }
    }, true);
  }

  // ---------- the address: #...&home=<id>&by=rent-2-price
  function address() {
    quiet(() => {
      const parts = location.hash.slice(1).split('&').filter((p) => p && !/^(home|by)=/.test(p));
      if (st.on) {
        parts.push(`home=${st.hood && st.view === 'hood' ? encodeURIComponent(st.hood.id) : 'all'}`);
        if (st.kind !== 'sale' || st.rooms !== '0' || st.by !== 'm') parts.push(`by=${st.kind}-${st.rooms}-${st.by}`);
      }
      history.replaceState(history.state, '', parts.length ? `#${parts.join('&')}` : location.pathname + location.search);
    });
  }
  async function copyLink() {
    address();
    const text = location.href;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const t = el('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); ok = quiet(() => document.execCommand('copy'), false); t.remove();
    }
    app.toast(ok ? 'Link copied' : 'Copy the link from the address bar');
  }
  function readAddress(hash) {
    const m = /[#&]home=([^&]{1,200})/.exec(hash);
    if (!m) return false;
    const by = /[#&]by=(sale|rent)-([0-4])-(m|price|change|yield|n)(?:&|$)/.exec(hash), id = quiet(() => decodeURIComponent(m[1]), '');
    if (by) { st.kind = by[1]; st.rooms = by[2]; st.by = st.sort = by[3]; }
    turnOn(true).then((yes) => {
      const h = yes && data.byId.get(id);
      if (h) openHood(h, !/[#&](at|s)=/.test(hash)); else if (yes && !/[#&](at|s)=/.test(hash)) flyCity();
    });
    return true;
  }

  // ---------- on and off
  const button = press('round', '', () => (st.on ? turnOff() : turnOn()), 'Prices');
  button.innerHTML = svg('home');
  button.setAttribute('aria-pressed', 'false');
  side?.append(button);
  const flyCity = () => map.flyTo({ center: CITY, zoom: 12.4, pitch: 40, bearing: 0, duration: 3200, essential: true });
  function lookAt() { button.classList.toggle('on', st.on); button.setAttribute('aria-pressed', String(st.on)); bar.hidden = !st.on; document.body.classList.toggle('homes', st.on); }
  async function turnOn(still) {
    if (st.on) return !!data;
    st.on = true;
    button.classList.add('on');
    const slow = setTimeout(() => app.toast('Loading prices…'), 700);
    try { await load(); } catch (e) {
      console.warn('homes', e?.message || e);
      st.on = false; lookAt(); app.toast('The prices are not reachable right now');
      return false;
    } finally { clearTimeout(slow); }
    if (!st.on) return false;                  // switched off again while loading
    if (map.getZoom() > 12) loadBuildings();
    lookAt(); refresh();
    const c = map.getCenter(), away = Math.hypot((c.lng - CITY[0]) * 75, (c.lat - CITY[1]) * 111);
    if (!still && (away > 35 || map.getZoom() < 9)) flyCity();
    nearAds();
    return true;
  }
  function turnOff() {
    closePanel();
    st.on = false; over = overB = null;
    erase(); lookAt(); address(); find.hidden = true;
    map.getCanvas().style.cursor = '';
  }

  app.on('style', () => { styled = true; draw(); });
  for (const n of ['palette', 'settings']) app.on(n, () => { if (st.on && data) { rescale(); legend(); render(); force(); } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.view && !e.defaultPrevented && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) back(); });
  let sized = 0;
  addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { render(); measure(); }, 150); });
  addEventListener('hashchange', () => { const m = /[#&]home=([^&]{1,200})/.exec(location.hash); if (m && quiet(() => decodeURIComponent(m[1])) !== (st.hood?.id || 'all')) { if (st.on && data) { const h = data.byId.get(quiet(() => decodeURIComponent(m[1]), '')); if (h) openHood(h); } else readAddress(location.hash); } });
  const studio = document.getElementById('studio');
  if (studio) new MutationObserver(() => { if (studio.classList.contains('open') && st.view) closePanel(); }).observe(studio, { attributes: true, attributeFilter: ['class'] });
  readAddress(FIRST_HASH);
}
