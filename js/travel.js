// Search, places, directions and driving. The position leaves the browser only as the start of a way the user asked for.
import { svg } from './icons.js?v=3';

const PHOTON = 'https://photon.komoot.io/api/';
const VALHALLA = 'https://valhalla1.openstreetmap.de/route?json=';
const FIRST_HASH = typeof location === 'undefined' ? '' : location.hash; // before anything rewrites it
const MODES = { auto: ['car', 'Car', 60], bicycle: ['bike', 'Bike', 20], pedestrian: ['walk', 'Walk', 9] };
const EMPTY = { type: 'FeatureCollection', features: [] };
const RAD = Math.PI / 180;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function button(cls, icon, label, text) {
  const b = el('button', cls);
  b.type = 'button';
  if (icon) { const i = el('span', 'tv-i'); i.innerHTML = svg(icon) || ''; b.append(i); } // our own drawings only
  if (text) b.append(el('span', '', text));
  b.setAttribute('aria-label', label);
  b.title = label;
  return b;
}
function metresBetween(a, b) {
  const x = (b[0] - a[0]) * RAD * Math.cos((a[1] + b[1]) / 2 * RAD), y = (b[1] - a[1]) * RAD;
  return Math.hypot(x, y) * 6371000;
}
function bearingOf(a, b) {
  return Math.atan2((b[0] - a[0]) * Math.cos((a[1] + b[1]) / 2 * RAD), b[1] - a[1]) / RAD;
}
function moved(p, bearing, metres) {
  const d = metres / 6371000 / RAD;
  return [p[0] + d * Math.sin(bearing * RAD) / Math.max(0.05, Math.cos(p[1] * RAD)), p[1] + d * Math.cos(bearing * RAD)];
}
const turnBetween = (a, b) => ((b - a) % 360 + 540) % 360 - 180;
function decode(text) {
  const out = []; let i = 0, lat = 0, lng = 0;
  const next = () => { let b, s = 0, r = 0; do { b = text.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < text.length) { lat += next(); lng += next(); out.push([lng / 1e6, lat / 1e6]); }
  return out;
}
function far(m) {
  if (m < 1000) return `${m < 20 ? Math.round(m) : Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}
function long(s) {
  const m = Math.max(1, Math.round(s / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
// The sign for a turn, drawn from the number Valhalla gives the manoeuvre
function sign(type) {
  const open = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  if (type >= 4 && type <= 6) return `${open}<path d="M14 42V8M14 9h22l-6 8 6 8H14"/></svg>`;
  if (type === 26 || type === 27) return `${open}<circle cx="24" cy="21" r="9"/><path d="M24 44V31M33 17l9-7M34 9h8v8"/></svg>`;
  if (type === 12 || type === 13) return `${open}<g${type === 12 ? '' : ' transform="matrix(-1 0 0 1 48 0)"'}><path d="M14 42V18a10 10 0 0 1 20 0v14M26 25l8 8 8-8"/></g></svg>`;
  const angle = { 9: 45, 18: 45, 20: 45, 23: 35, 37: 35, 2: 90, 10: 90, 11: 135, 16: -45, 19: -45, 21: -45, 24: -35, 38: -35, 3: -90, 15: -90, 14: -135 }[type] || 0;
  if (!angle) return `${open}<path d="M24 43V8M12 19L24 7l12 12"/></svg>`;
  const x = 24 + 17 * Math.sin(angle * RAD), y = 24 - 17 * Math.cos(angle * RAD);
  const tip = d => `${(x - 11 * Math.sin((angle + d) * RAD)).toFixed(1)} ${(y + 11 * Math.cos((angle + d) * RAD)).toFixed(1)}`;
  return `${open}<path d="M24 44V24L${x.toFixed(1)} ${y.toFixed(1)}M${tip(42)}L${x.toFixed(1)} ${y.toFixed(1)}L${tip(-42)}"/></svg>`;
}

export function startTravel(app) {
  const { map } = app;
  const sheet = document.getElementById('sheet');
  const side = document.getElementById('side');
  let place = null, route = null, nav = null, mode = 'auto', routeJob = null, viewBefore = null;
  let pin = null, arrow = null, locating = null, ticket = 0;

  // ---------- the way on the map
  function drawRoute() {
    if (!map.getStyle()) return;
    const data = route ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route.points } } : EMPTY;
    const have = map.getSource('route-line');
    if (have) have.setData(data); else map.addSource('route-line', { type: 'geojson', data });
    const before = (map.getStyle().layers || []).find(l => l.type === 'symbol')?.id;
    const p = app.palette, w = (a, b, c) => ['interpolate', ['exponential', 1.4], ['zoom'], 6, a, 14, b, 18, c];
    const line = (id, paint) => {
      if (!map.getLayer(id)) map.addLayer({ id, type: 'line', source: 'route-line', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint }, before);
    };
    line('route-glow', { 'line-color': p.route, 'line-width': w(14, 30, 70), 'line-blur': w(12, 24, 54), 'line-opacity': 0.55 });
    line('route-casing', { 'line-color': p.dark === false ? '#ffffff' : '#0a0612', 'line-width': w(6, 13, 34) });
    line('route-core', { 'line-color': p.route, 'line-width': w(3.5, 8, 24) });
  }
  function setRoute(next) {
    route = next;
    drawRoute();
    app.emit('route', next && { points: next.points, steps: next.steps, metres: next.metres, seconds: next.seconds });
  }
  app.on('style', drawRoute);

  // ---------- pin and arrow
  function setPin(lngLat) {
    pin?.remove(); pin = null;
    if (!lngLat) return;
    const e = el('div', 'tv-pin');
    e.innerHTML = '<svg viewBox="0 0 40 52"><path d="M20 51C15 40 2 32 2 19a18 18 0 0 1 36 0c0 13-13 21-18 32z"/><circle cx="20" cy="19" r="7"/></svg>';
    pin = new maplibregl.Marker({ element: e, anchor: 'bottom' }).setLngLat(lngLat).addTo(map);
  }
  function setMe(lngLat, heading, speed, pretend) {
    if (!arrow) {
      const e = el('div', 'tv-me');
      e.innerHTML = '<svg viewBox="0 0 64 64"><path d="M32 5l21 50c1 3-2 5-4 4L32 50 15 59c-2 1-5-1-4-4z"/></svg>';
      arrow = new maplibregl.Marker({ element: e, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(lngLat).addTo(map);
    }
    arrow.setLngLat(lngLat).setRotation(heading || 0);
    app.emit('me', { lngLat, heading: heading || 0, speed: speed || 0, pretend: !!pretend });
  }
  function dropMe() { arrow?.remove(); arrow = null; }

  // ---------- search
  const box = el('form', 'tv-search card');
  const list = el('div', 'tv-list card');
  const input = el('input');
  const clear = button('tv-clear', 'close', 'Clear');
  const glass = el('span', 'tv-i'); glass.innerHTML = svg('search') || '';
  Object.assign(input, { type: 'text', placeholder: 'Search', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' });
  input.setAttribute('aria-label', 'Search for a place');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-controls', 'tv-list');
  input.setAttribute('aria-expanded', 'false');
  list.id = 'tv-list'; list.setAttribute('role', 'listbox'); list.hidden = true; clear.hidden = true;
  box.append(glass, input, clear);
  document.getElementById('search').append(box, list);
  let timer = 0, asking = null, found = [], at = -1;

  const closeList = () => { list.hidden = true; at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const openList = () => { list.hidden = false; input.setAttribute('aria-expanded', 'true'); };
  function stopAsking() { clearTimeout(timer); asking?.abort(); asking = null; }
  function mark(i) {
    at = i;
    [...list.querySelectorAll('button')].forEach((b, n) => { b.classList.toggle('on', n === i); b.setAttribute('aria-selected', String(n === i)); });
    if (i >= 0) input.setAttribute('aria-activedescendant', `tv-r${i}`);
  }
  async function ask(q) {
    const job = asking = new AbortController();
    const c = map.getCenter(), lang = [app.settings?.lang, (navigator.language || '').slice(0, 2)].find(l => ['en', 'de', 'fr'].includes(l));
    const url = new URLSearchParams({ q, limit: 6, lat: c.lat.toFixed(3), lon: c.lng.toFixed(3) });
    if (lang) url.set('lang', lang);
    try {
      const r = await fetch(`${PHOTON}?${url}`, { signal: job.signal });
      if (!r.ok) throw new Error(r.status);
      const data = await r.json();
      if (job !== asking) return;
      found = (data.features || []).filter(f => f.geometry?.coordinates).map(f => {
        const p = f.properties || {}, street = [p.street, p.housenumber].filter(Boolean).join(' ');
        const name = p.name || street || p.city || 'Place';
        return { name, sub: [...new Set([street, p.district, p.city, p.state, p.country])].filter(t => t && t !== name).slice(0, 3).join(', '), lngLat: f.geometry.coordinates.slice(0, 2), extent: p.extent };
      });
      list.replaceChildren(...found.map((f, i) => {
        const b = el('button'); b.type = 'button'; b.id = `tv-r${i}`; b.tabIndex = -1; b.setAttribute('role', 'option');
        b.append(el('b', '', f.name), el('small', '', f.sub));
        b.onclick = () => take(i);
        return b;
      }));
      if (!found.length) list.append(el('p', '', 'Nothing found'));
      mark(-1); openList();
    } catch (e) {
      if (e.name === 'AbortError' || job !== asking) return;
      found = []; list.replaceChildren(el('p', '', 'Search is not reachable right now')); openList();
    }
  }
  function take(i) {
    const f = found[i];
    if (!f) return;
    stopAsking(); input.value = f.name; clear.hidden = false; closeList(); input.blur();
    if (nav) stopNav();
    choose(f, true);
  }
  input.oninput = () => {
    stopAsking();
    const q = input.value.trim();
    clear.hidden = !input.value;
    if (q.length < 3) { found = []; closeList(); return; }
    timer = setTimeout(() => ask(q), 350);
  };
  input.onfocus = () => { if (found.length) openList(); };
  input.onkeydown = e => {
    if (e.key === 'Escape') { closeList(); input.blur(); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && found.length) {
      e.preventDefault(); openList();
      mark((at + (e.key === 'ArrowDown' ? 1 : -1) + found.length + (at < 0 && e.key === 'ArrowUp' ? 1 : 0)) % found.length);
    }
  };
  box.onsubmit = e => {
    e.preventDefault();
    const q = input.value.trim();
    if (found.length && !list.hidden) take(Math.max(0, at)); else if (q.length >= 3) { stopAsking(); ask(q); }
  };
  clear.onclick = () => { stopAsking(); input.value = ''; found = []; clear.hidden = true; closeList(); input.focus(); };
  document.addEventListener('pointerdown', e => { if (!document.getElementById('search').contains(e.target)) closeList(); });

  // ---------- places
  function choose(p, fly) {
    cancelRoute();
    if (route) setRoute(null);
    place = p;
    setPin(p.lngLat);
    app.emit('place', { name: p.name, sub: p.sub, lngLat: p.lngLat });
    placeCard();
    if (!fly) return;
    viewBefore = map.getCenter().toArray();
    if (p.extent?.length === 4 && metresBetween(p.extent.slice(0, 2), p.extent.slice(2)) > 1500)
      map.fitBounds([[p.extent[0], p.extent[3]], [p.extent[2], p.extent[1]]], { padding: 60, maxZoom: 16, duration: 2200 });
    else map.flyTo({ center: p.lngLat, zoom: Math.max(map.getZoom(), 16), pitch: 50, duration: 2200 });
  }
  function closeAll() {
    cancelRoute();
    if (route) setRoute(null);
    place = null; setPin(null); sheet.replaceChildren(); app.emit('place', null);
  }
  function head(title, sub, onClose) {
    const h = el('div', 'tv-head'), t = el('div', 'tv-title');
    t.append(el('h2', '', title)); if (sub) t.append(el('p', '', sub));
    const x = button('tv-x', 'close', 'Close'); x.onclick = onClose;
    h.append(t, x);
    return h;
  }
  function placeCard() {
    const card = el('section', 'card tv-card'), row = el('div', 'tv-row');
    const go = button('primary tv-go', 'route', 'Directions', 'Directions'), share = button('tv-x', 'share', 'Share');
    go.onclick = () => directions(); share.onclick = sharePlace;
    row.append(go, share);
    card.append(head(place.name, place.sub, closeAll), row);
    sheet.replaceChildren(card);
  }
  async function sharePlace() {
    const [lng, lat] = place.lngLat;
    const url = `${location.origin}${location.pathname}#place=${lat.toFixed(5)},${lng.toFixed(5)}&name=${encodeURIComponent(place.name)}`;
    try {
      if (navigator.share) await navigator.share({ title: place.name, url });
      else { await navigator.clipboard.writeText(url); app.toast('Link copied'); }
    } catch (e) { if (e.name !== 'AbortError') app.toast('Sharing did not work'); }
  }
  const spot = ll => ({ name: 'Chosen spot', sub: `${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}`, lngLat: [ll.lng, ll.lat] });
  let heldAt = 0, hold = 0;
  map.on('click', e => {
    if (nav || Date.now() - heldAt < 700) return;
    const { x, y } = e.point;
    const f = map.queryRenderedFeatures([[x - 12, y - 12], [x + 12, y + 12]]).find(q => q.layer.type === 'symbol' && (q.layer.id === 'places' || q.sourceLayer === 'poi'));
    if (!f) return;
    const p = f.properties, kind = String(p.subclass || p.class || 'place').replace(/_/g, ' ');
    const sub = kind[0].toUpperCase() + kind.slice(1);
    choose({ name: (p.name || '').replace(/[\u1800-\u18af\u202f\u200c\u200d]+/g, ' ').replace(/\s+/g, ' ').trim() || p['name:latin'] || sub, sub, lngLat: f.geometry.type === 'Point' ? f.geometry.coordinates.slice() : e.lngLat.toArray() });
  });
  const held = ll => { if (nav || Date.now() - heldAt < 700) return; heldAt = Date.now(); choose(spot(ll)); };
  map.on('contextmenu', e => { e.preventDefault(); held(e.lngLat); });
  map.on('touchstart', e => { clearTimeout(hold); if (e.points.length === 1) hold = setTimeout(() => { held(e.lngLat); navigator.vibrate?.(15); }, 550); });
  for (const n of ['touchend', 'touchcancel', 'dragstart', 'zoomstart', 'rotatestart', 'pitchstart']) map.on(n, () => clearTimeout(hold));

  // ---------- directions
  const position = () => new Promise((ok, no) => navigator.geolocation
    ? navigator.geolocation.getCurrentPosition(p => ok([p.coords.longitude, p.coords.latitude]), no, { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 })
    : no(new Error('none')));
  function cancelRoute() { ticket++; routeJob?.abort(); routeJob = null; }

  async function fetchRoute(from, to, costing) {
    const job = routeJob = new AbortController(), limit = setTimeout(() => job.abort('slow'), 20000);
    const at = p => ({ lon: +p[0].toFixed(6), lat: +p[1].toFixed(6) });
    try {
      const r = await fetch(VALHALLA + encodeURIComponent(JSON.stringify({ locations: [at(from), at(to)], costing, units: 'kilometers' })), { signal: job.signal });
      const data = await r.json().catch(() => ({}));
      if (r.status === 429 || r.status >= 500) throw new Error('The route service is busy. Try again in a moment.');
      if (!r.ok || !data.trip) throw new Error(data.error_code === 154 ? 'That is too far for this way of travelling.' : 'No way found to this place.');
      const points = [], steps = [];
      for (const leg of data.trip.legs) {
        const base = Math.max(0, points.length - 1), shape = decode(leg.shape);
        points.push(...(points.length ? shape.slice(1) : shape));
        for (const m of leg.maneuvers) steps.push({ type: m.type, text: m.instruction || '', street: (m.street_names || [])[0] || '', metres: m.length * 1000, seconds: m.time, index: base + m.begin_shape_index, lngLat: points[base + m.begin_shape_index] });
      }
      if (points.length < 2) throw new Error('You are already there.');
      const along = [0];
      for (let i = 1; i < points.length; i++) along.push(along[i - 1] + metresBetween(points[i - 1], points[i]));
      return { points, steps, along, total: along[along.length - 1], metres: data.trip.summary.length * 1000, seconds: data.trip.summary.time, costing };
    } catch (e) {
      if (job.signal.aborted && job.signal.reason !== 'slow') throw new DOMException('stopped', 'AbortError');
      if (job.signal.aborted) throw new Error('The route service is too slow right now.');
      throw e instanceof TypeError ? new Error('No connection to the route service.') : e;
    } finally { clearTimeout(limit); }
  }

  async function directions(again) {
    const goal = place, middle = map.getCenter().toArray();
    let start = again;
    cancelRoute();
    const mine = ticket;
    routeCard('Finding the way…');
    if (!start) {
      try { start = { at: await position(), real: true }; } catch { start = null; }
      if (mine !== ticket) return;
      if (start && metresBetween(start.at, goal.lngLat) > 1500000) { start = null; app.toast('You are far away, so the way starts on the map'); }
      if (!start) {
        let p = middle;
        if (metresBetween(p, goal.lngLat) < 300) p = viewBefore && metresBetween(viewBefore, goal.lngLat) < 300000 ? viewBefore : p;
        if (metresBetween(p, goal.lngLat) < 300) p = moved(goal.lngLat, 225, 2500);
        start = { at: p, real: false };
      }
    }
    try {
      const r = await fetchRoute(start.at, goal.lngLat, mode);
      if (mine !== ticket) return;
      r.start = start; setRoute(r); routeCard();
      const b = new maplibregl.LngLatBounds(r.points[0], r.points[0]);
      r.points.forEach(p => b.extend(p));
      map.fitBounds(b, { padding: { top: 100, bottom: Math.min(290, innerHeight * 0.4), left: 50, right: 70 }, pitch: 30, bearing: 0, duration: 1400, maxZoom: 16 });
    } catch (e) {
      if (e.name === 'AbortError' || mine !== ticket) return;
      if (route) setRoute(null);
      routeCard(e.message, start);
    }
  }
  function routeCard(message, start) {
    const card = el('section', 'card tv-card'), seg = el('div', 'tv-modes');
    for (const [id, [icon, label]] of Object.entries(MODES)) {
      const b = button(id === mode ? 'on' : '', icon, label); b.setAttribute('aria-pressed', String(id === mode));
      b.onclick = () => { if (mode === id) return; mode = id; directions(route?.start || start); };
      seg.append(b);
    }
    card.append(head(place.name, message || !route ? '' : route.start.real ? 'From your position' : 'From the map', () => { cancelRoute(); if (route) setRoute(null); placeCard(); }), seg);
    if (message) { const p = el('p', 'tv-note', message); p.setAttribute('role', 'status'); card.append(p); }
    else {
      const big = el('div', 'tv-big'), go = button('primary tv-go', 'play', 'Start', 'Start');
      big.append(el('strong', '', long(route.seconds)), el('span', '', far(route.metres)));
      go.onclick = () => startNav();
      card.append(big, go);
    }
    sheet.replaceChildren(card);
  }

  // ---------- following the way
  function pointAt(r, d) {
    d = clamp(d, 0, r.total);
    let a = 0, b = r.along.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (r.along[m] <= d) a = m; else b = m; }
    const len = r.along[b] - r.along[a], t = len ? (d - r.along[a]) / len : 0, p = r.points[a], q = r.points[b];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  }
  function nearest(r, p) {
    const k = Math.cos(p[1] * RAD); let best = Infinity, d = 0;
    for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1], b = r.points[i], dx = (b[0] - a[0]) * k, dy = b[1] - a[1], l = dx * dx + dy * dy;
      const t = l ? clamp(((p[0] - a[0]) * k * dx + (p[1] - a[1]) * dy) / l, 0, 1) : 0;
      const m = metresBetween(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      if (m < best) { best = m; d = r.along[i - 1] + (r.along[i] - r.along[i - 1]) * t; }
    }
    return { off: best, d };
  }
  async function keepAwake(n) {
    try { const l = await navigator.wakeLock?.request('screen'); if (nav === n) n.lock = l; else l?.release(); } catch { /* not allowed: fine */ }
  }
  document.addEventListener('visibilitychange', () => { if (nav && document.visibilityState === 'visible') { nav.last = 0; keepAwake(nav); } });

  function navCard(n) {
    const turn = el('section', 'card tv-turn'), icon = el('span', 'tv-sign'), text = el('div', 'tv-title');
    const metres = el('strong'), street = el('p');
    text.append(metres, street); turn.append(icon, text);
    const bar = el('section', 'card tv-bar'), left = el('div', 'tv-left'), mins = el('strong'), rest = el('span');
    const back = button('tv-back primary', 'locate', 'Follow again'), stop = button('tv-stop', 'stop', 'Stop', 'Stop');
    left.append(mins, rest); bar.append(left, back, stop);
    back.hidden = true;
    back.onclick = () => { n.follow = true; back.hidden = true; };
    stop.onclick = () => stopNav();
    sheet.replaceChildren(turn, bar);
    n.ui = { icon, metres, street, mins, rest, back, type: -1 };
  }
  function updateCard(n) {
    const r = n.r, u = n.ui, put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    const s = r.steps.find(q => r.along[q.index] > n.d + 4) || r.steps[r.steps.length - 1];
    if (u.type !== s.type) { u.type = s.type; u.icon.innerHTML = sign(s.type); }
    put(u.metres, far(Math.max(0, r.along[s.index] - n.d)));
    put(u.street, s.type >= 4 && s.type <= 6 ? 'Destination' : s.street || s.text);
    put(u.mins, long(r.seconds * (1 - n.d / r.total)));
    put(u.rest, far(r.total - n.d));
  }
  function startNav() {
    if (!route) return;
    stopLocate(); stopNav(true);
    const r = route, n = nav = { r, d: 0, follow: true, down: null, last: 0, card: 0, speed: 0, bearing: bearingOf(r.points[0], pointAt(r, 40)), pretend: !r.start.real, begun: 0 };
    n.from = { zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), center: map.getCenter().toArray() };
    n.at = r.points[0]; n.head = n.bearing;
    n.cruise = Math.max(MODES[r.costing][2] / 3.6, r.total / 170);
    map.stop(); setPin(place ? place.lngLat : r.points[r.points.length - 1]);
    navCard(n); updateCard(n); keepAwake(n);
    if (!n.pretend) {
      n.goal = r.points[0];
      n.watch = navigator.geolocation.watchPosition(p => {
        if (nav !== n) return;
        const ll = [p.coords.longitude, p.coords.latitude], near = nearest(r, ll);
        if (!n.fixed && near.off > 250) { navigator.geolocation.clearWatch(n.watch); n.watch = null; n.pretend = true; return; }
        n.fixed = true; n.d = near.d; n.speed = p.coords.speed || 0;
        n.goal = near.off < 25 ? pointAt(r, near.d) : ll;
        n.head = p.coords.heading != null && !Number.isNaN(p.coords.heading) && n.speed > 0.7 ? p.coords.heading : bearingOf(n.goal, pointAt(r, near.d + 25));
        if (r.total - near.d < 20) arrived();
      }, () => { if (nav === n && !n.fixed) { n.pretend = true; app.toast('No position, so this is a pretended drive'); } }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 12000 });
    }
    n.frame = requestAnimationFrame(t => step(n, t));
  }
  function step(n, now) {
    if (nav !== n) return;
    const dt = n.last ? Math.min(0.1, (now - n.last) / 1000) : 0.016, r = n.r;
    n.last = now; n.begun += dt;
    if (n.pretend) {
      const ahead = clamp(n.cruise * 1.2, 14, 400);
      const bend = Math.abs(turnBetween(bearingOf(pointAt(r, n.d), pointAt(r, n.d + ahead * 0.5)), bearingOf(pointAt(r, n.d + ahead), pointAt(r, n.d + ahead * 1.5))));
      const wish = Math.min(n.cruise * (r.total > 9000 ? 1 : 1 - 0.5 * clamp(bend / 90, 0, 1)), Math.max(3, (r.total - n.d) * 0.7));
      n.speed += (wish - n.speed) * (1 - Math.exp(-dt * 1.8));
      n.d = Math.min(r.total, n.d + n.speed * dt);
      n.at = pointAt(r, n.d);
      if (r.total - n.d > 2) n.head = bearingOf(pointAt(r, n.d - 3), pointAt(r, n.d + clamp(n.speed * 0.8, 8, 200)));
    } else {
      const k = 1 - Math.exp(-dt * 3);
      n.at = [n.at[0] + (n.goal[0] - n.at[0]) * k, n.at[1] + (n.goal[1] - n.at[1]) * k];
    }
    n.bearing += turnBetween(n.bearing, n.head) * (1 - Math.exp(-dt * 2.6));
    setMe(n.at, n.pretend ? n.head : n.bearing, n.speed, n.pretend);
    if (n.follow && !n.down) {
      const t = clamp(n.begun / 1.8, 0, 1), e = t * t * (3 - 2 * t), f = n.from;
      const zoom = 16.8 - clamp(Math.log2(Math.max(1, n.speed / 28)) * 0.75, 0, 3.6);
      map.jumpTo({
        center: [f.center[0] + (n.at[0] - f.center[0]) * e, f.center[1] + (n.at[1] - f.center[1]) * e],
        zoom: f.zoom + (zoom - f.zoom) * e, pitch: f.pitch + (62 - f.pitch) * e,
        bearing: f.bearing + turnBetween(f.bearing, n.bearing) * e,
        padding: { top: map.getContainer().clientHeight * 0.3 * e, bottom: 0, left: 0, right: 0 },
      });
    }
    if (now - n.card > 200) { n.card = now; updateCard(n); }
    if (n.pretend && r.total - n.d < 1.5) { arrived(); return; }
    n.frame = requestAnimationFrame(t => step(n, t));
  }
  function endNav() {
    const n = nav; nav = null;
    if (!n) return;
    cancelAnimationFrame(n.frame);
    if (n.watch != null) navigator.geolocation.clearWatch(n.watch);
    n.lock?.release?.().catch(() => {});
    dropMe();
  }
  function arrived() {
    endNav();
    const card = el('section', 'card tv-card'), done = button('primary tv-go', 'check', 'Done', 'Done');
    const end = () => { closeAll(); map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, pitch: 45, duration: 800 }); };
    done.onclick = end;
    card.append(head('You are there', place ? place.name : '', end), done);
    sheet.replaceChildren(card);
  }
  function stopNav(quiet) {
    if (!nav) return;
    endNav();
    if (quiet) return;
    map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, pitch: 45, duration: 800 });
    if (place && route) routeCard(); else closeAll();
  }
  // jumpTo on every frame would cancel a drag, so the camera waits while a finger is down
  const area = map.getCanvasContainer();
  const pause = () => { if (nav && nav.follow) { nav.follow = false; nav.ui.back.hidden = false; } if (locating) locating.follow = false; };
  area.addEventListener('pointerdown', e => { if (nav) nav.down = [e.clientX, e.clientY]; }, { capture: true });
  addEventListener('pointermove', e => { if (nav?.down && Math.hypot(e.clientX - nav.down[0], e.clientY - nav.down[1]) > 6) pause(); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (nav) nav.down = null; });
  area.addEventListener('touchend', e => { if (nav && !e.touches.length) nav.down = null; });
  area.addEventListener('wheel', pause, { passive: true });
  map.on('dragstart', pause);

  // ---------- the two round buttons
  const locate = button('round', 'locate', 'My position'), drive = button('round', 'drive', 'Drive around');
  side.append(locate, drive);
  function stopLocate() {
    if (!locating) return;
    navigator.geolocation.clearWatch(locating.id); locating = null; locate.classList.remove('on'); dropMe();
  }
  locate.onclick = () => {
    if (nav) { nav.follow = true; nav.ui.back.hidden = true; return; }
    if (locating && !locating.follow && locating.at) { locating.follow = true; map.easeTo({ center: locating.at, duration: 600 }); return; }
    if (locating) { stopLocate(); return; }
    if (!navigator.geolocation) { app.toast('This browser does not know its position'); return; }
    const l = locating = { follow: true, at: null };
    locate.classList.add('on');
    l.id = navigator.geolocation.watchPosition(p => {
      if (locating !== l) return;
      const first = !l.at, c = p.coords;
      l.at = [c.longitude, c.latitude];
      setMe(l.at, c.heading || 0, c.speed || 0, false);
      if (first) map.flyTo({ center: l.at, zoom: Math.max(16, map.getZoom()), duration: 1800 });
      else if (l.follow) map.easeTo({ center: l.at, duration: 700 });
    }, e => {
      if (locating !== l || (l.at && e.code !== 1)) return;
      stopLocate(); app.toast(e.code === 1 ? 'Your position is not allowed for this page' : 'Your position was not found');
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 });
  };
  drive.onclick = async () => {
    if (drive.disabled) return;
    if (nav) { stopNav(); return; }
    stopLocate(); closeAll();
    const mine = ticket, from = map.getCenter().toArray(), first = Math.random() * 360;
    drive.disabled = true; drive.classList.add('on');
    let problem = 'No streets here. Move the map to a town.';
    try {
      for (let i = 0; i < 3; i++) {
        if (i) await sleep(1100); // the free service wants at most one question a second
        if (mine !== ticket) return;
        try {
          const r = await fetchRoute(from, moved(from, first + i * 120, 3000), 'auto');
          if (mine !== ticket) return;
          if (r.total < 800 || metresBetween(from, r.points[0]) > 5000) continue;
          r.start = { at: from, real: false }; setRoute(r); startNav();
          return;
        } catch (e) { if (e.name === 'AbortError') return; if (!/^No way/.test(e.message)) { problem = e.message; break; } }
      }
      app.toast(problem);
    } finally { drive.disabled = false; drive.classList.remove('on'); }
  };

  // ---------- start: a shared place in the link
  if (map.isStyleLoaded()) drawRoute();
  const m = /[#&]place=(-?[\d.]+),(-?[\d.]+)(?:&name=([^&]*))?/.exec(FIRST_HASH);
  if (m && Math.abs(+m[1]) <= 85 && Math.abs(+m[2]) <= 180) {
    let name = 'Shared place';
    try { name = decodeURIComponent(m[3] || '').slice(0, 120) || name; } catch { /* broken link text */ }
    choose({ name, sub: `${(+m[1]).toFixed(5)}, ${(+m[2]).toFixed(5)}`, lngLat: [+m[2], +m[1]] }, true);
  }
}
