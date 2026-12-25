// The game display at the bottom left: a radar, two slim bars, and a card with the street you are in.
import { makeStyle } from './style.js?v=5';
import { svg, addIcons } from './icons.js?v=5';

const STEP = 50;            // the radar moves at most 20 times a second
const LOOK = 500;           // the street is read at most twice a second
const SHOW = 4000;          // how long the place card stays
const PITCH = 45;
const FAST = 36;            // metres a second (130 km/h) fill the speed bar
const KEY = 'neon.radar';
const DISTRICT = { suburb: 5000, quarter: 3000, neighbourhood: 2000, borough: 7000 };
const TOWN = { city: 20000, town: 7000, village: 3000, hamlet: 1500 };
const ARROW = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 27 27 16 21.5 5 27Z"/></svg>';

const rad = (d) => d * Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const quiet = (fn, other) => { try { return fn(); } catch { return other; } };

function toLngLat(p) {
  if (!p) return null;
  const lng = Array.isArray(p) ? p[0] : p.lng ?? p.lon;
  const lat = Array.isArray(p) ? p[1] : p.lat;
  return Number.isFinite(lng) && Number.isFinite(lat) ? { lng, lat } : null;
}

// metres from a to b on a flat piece of ground around a: precise enough near by
function flat(a, b) {
  let dx = b.lng - a.lng;
  if (dx > 180) dx -= 360; else if (dx < -180) dx += 360;
  return [dx * 111320 * Math.cos(rad(a.lat)), (b.lat - a.lat) * 110574];
}
const metres = (a, b) => Math.hypot(...flat(a, b));

// the point of the piece a-b (flat metres) nearest to 0,0: [distance, share of the piece]
function nearest(a, b) {
  const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y;
  const t = l ? clamp(-(a[0] * x + a[1] * y) / l, 0, 1) : 0;
  return [Math.hypot(a[0] + t * x, a[1] + t * y), t];
}

function merc(p) {
  const s = clamp(Math.sin(rad(p.lat)), -0.9999, 0.9999);
  return [p.lng / 360 + 0.5, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
}

function el(cls, parent, html = '') {
  const e = document.createElement('div');
  e.className = cls;
  e.innerHTML = html;
  parent.append(e);
  return e;
}

export function startHud(app) {
  const root = document.getElementById('hud');
  const map = app?.map;
  if (!root || !map) return;

  const box = el('hud-box', root);
  const radar = el('hud-radar', box);
  const mapBox = el('hud-map', radar);
  el('hud-shade', radar);
  const dot = el('hud-dot', radar);
  const north = el('hud-north', radar, 'N');
  el('hud-arrow', radar, ARROW);
  const bars = el('hud-bars', box, '<div class="hud-bar way"><i></i></div><div class="hud-bar fast"><i></i></div>');
  const [wayBar, fastBar] = bars.querySelectorAll('i');
  const card = el('hud-place', root, '<b></b><span></span>');
  const [street, area] = card.children;
  dot.hidden = bars.hidden = true;
  radar.tabIndex = 0;
  radar.setAttribute('role', 'button');
  radar.setAttribute('aria-label', 'Radar: small or large');
  card.setAttribute('aria-live', 'polite');

  let mini = null, broken = false, lastStyle = '';
  let me = null, meAt = 0, meGap = 0, route = null, place = null;
  let shown = quiet(() => localStorage.getItem(KEY), null) !== '0';
  let clean = document.body.classList.contains('clean');
  let view = null;          // what the radar shows now: { lng, lat, bearing, zoom }

  const visible = () => shown && !clean;

  /* ---------- the radar's map ---------- */
  function buildStyle() {
    if (broken || !visible() || !app.palette) return;
    const style = quiet(() => makeStyle(app.palette, { ...app.settings, buildings: false, labels: false, icons: true }), null);
    if (!style) return;
    const text = JSON.stringify(style);
    if (mini && text === lastStyle) return;
    lastStyle = text;
    if (mini) { quiet(() => mini.setStyle(style, { diff: false })); return; }
    try {
      const c = map.getCenter();
      mini = new maplibregl.Map({
        container: mapBox, style, center: [c.lng, c.lat], zoom: clamp(map.getZoom() - 3, 11, 16),
        bearing: map.getBearing(), pitch: PITCH, maxPitch: 60,
        interactive: false, attributionControl: false, fadeDuration: 0, refreshExpiredTiles: false,
        maxTileCacheSize: 40, pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        canvasContextAttributes: { antialias: false },
      });
      mini.on('style.load', dress);
      mini.on('error', () => {});             // a missing tile is no reason for noise
    } catch {
      broken = true;
      mini = null;
    }
  }

  function dress() {
    quiet(() => addIcons(mini, app.palette));
    drawRoute();
    change();
  }

  function drawRoute() {
    if (!mini) return;
    quiet(() => {
      const data = { type: 'FeatureCollection', features: route ? [{
        type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route.points },
      }] : [] };
      const source = mini.getSource('hud-route');
      if (source) { source.setData(data); return; }
      mini.addSource('hud-route', { type: 'geojson', data });
      const before = mini.getLayersOrder().find((id) => mini.getLayer(id)?.type === 'symbol');
      const line = (id, color, width) => mini.addLayer({
        id, type: 'line', source: 'hud-route', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': width },
      }, before);
      line('hud-route-edge', app.palette.casing || app.palette.bg, 8);
      line('hud-route-line', app.palette.route, 5);
    });
  }

  let styleTimer = 0;
  function restyle() {
    clearTimeout(styleTimer);
    styleTimer = setTimeout(() => { buildStyle(); change(); }, mini ? 150 : 0);
  }

  /* ---------- moving it, only when something changed ---------- */
  let frame = 0, last = 0, dirty = false;
  function change() {
    dirty = true;
    if (!frame && visible()) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (!dirty || !visible()) return;
    if (now - last < STEP) { frame = requestAnimationFrame(tick); return; }
    last = now;
    dirty = false;
    quiet(move);
  }

  function move() {
    // far out, the radar waits until the main map rests: it would load tiles of half a continent
    if (!me && view && map.getZoom() < 9 && map.isMoving()) return;
    const c = me ? me.lngLat : map.getCenter();
    const aim = {
      lng: c.lng, lat: c.lat, zoom: clamp(map.getZoom() - 3, 11, 16),
      bearing: me && Number.isFinite(me.heading) ? me.heading : map.getBearing(),
    };
    // positions that come once a second are walked to softly, all others are taken at once
    if (me && view && meGap > 200 && metres(view, aim) < 400) {
      const turn = ((aim.bearing - view.bearing + 540) % 360 + 360) % 360 - 180;
      if (metres(view, aim) > 0.5 || Math.abs(turn) > 0.5) {
        aim.lng = view.lng + (aim.lng - view.lng) * 0.25;
        aim.lat = view.lat + (aim.lat - view.lat) * 0.25;
        aim.bearing = view.bearing + turn * 0.25;
        change();
      }
    }
    view = aim;
    if (mini) mini.jumpTo({ center: [aim.lng, aim.lat], zoom: aim.zoom, bearing: aim.bearing, pitch: PITCH });
    marks();
  }

  // N and the destination: the same perspective as the map, worked out here, so it also holds behind the camera
  function marks() {
    const w = radar.clientWidth, h = radar.clientHeight;
    if (!w || !h || !view) return;
    const b = rad(view.bearing);
    const put = (e, x, y, inset, stick) => {
      const t = Math.min((w / 2 - inset) / (Math.abs(x) || 1e-9), (h / 2 - inset) / (Math.abs(y) || 1e-9));
      const k = stick ? t : Math.min(1, t);
      e.style.transform = `translate(-50%, -50%) translate(${(x * k).toFixed(1)}px, ${(y * k).toFixed(1)}px)`;
      return t < 1;
    };
    put(north, -Math.sin(b), -Math.cos(b) * Math.cos(rad(PITCH)), 14, true);

    const end = route ? route.end : place;
    dot.hidden = !end;
    if (!end) return;
    const p = merc(end), q = merc(view), size = 512 * 2 ** view.zoom;
    let dx = p[0] - q[0];
    if (dx > 0.5) dx -= 1; else if (dx < -0.5) dx += 1;
    const ex = dx * size, ny = (q[1] - p[1]) * size;           // pixels to the east and to the north
    const x = ex * Math.cos(b) - ny * Math.sin(b);
    const y = ex * Math.sin(b) + ny * Math.cos(b);             // forwards
    const eye = 1.5 * h, deep = eye + y * Math.sin(rad(PITCH));
    const k = deep > eye * 0.05 ? eye / deep : 1e6;
    dot.classList.toggle('far', put(dot, x * k, -y * Math.cos(rad(PITCH)) * k, 12, false));
  }

  /* ---------- the two bars ---------- */
  let barsAt = 0;
  function drawBars(force) {
    bars.hidden = !(route || me);
    if (bars.hidden) return;
    const now = performance.now();
    if (!force && now - barsAt < 200) return;
    barsAt = now;
    const speed = me && Number.isFinite(me.speed) ? me.speed : 0;
    wayBar.style.transform = `scaleX(${route && me ? progress().toFixed(4) : 0})`;
    fastBar.style.transform = `scaleX(${clamp(speed / FAST, 0, 1).toFixed(3)})`;
  }

  function progress() {
    const { points, along } = route;
    const total = along[along.length - 1];
    if (!total) return 0;
    let best = Infinity, done = 0;
    let a = flat(me.lngLat, { lng: points[0][0], lat: points[0][1] });
    for (let i = 1; i < points.length; i++) {
      const b = flat(me.lngLat, { lng: points[i][0], lat: points[i][1] });
      const [d, t] = nearest(a, b);
      if (d < best) { best = d; done = along[i - 1] + t * (along[i] - along[i - 1]); }
      a = b;
    }
    return clamp(done / total, 0, 1);
  }

  /* ---------- the street card ---------- */
  const seen = new Map();   // places met so far: a town's own point is mostly outside the picture
  let sources = null, looked = 0, lookTimer = 0, hideTimer = 0;
  let candidate = '', current = '';

  function nameOf(p) {
    const lang = app.settings?.lang;
    const own = lang && lang !== 'local' ? p[`name:${lang}`] || p[`name_${lang}`] : '';
    return String(own || p.name || p['name:latin'] || '').replace(/[\u1800-\u18af\u202f\u200c\u200d]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function vectorSources() {
    if (sources?.length) return sources;
    sources = quiet(() => Object.entries(map.getStyle().sources).filter(([, s]) => s.type === 'vector').map(([id]) => id), []);
    return sources;
  }

  function features(from, sourceLayer) {
    const all = [];
    for (const id of vectorSources()) {
      quiet(() => { if (from.getSource(id)) all.push(...from.querySourceFeatures(id, { sourceLayer })); });
    }
    return all;
  }

  function findStreet(at) {
    const reach = clamp(40075016 * Math.cos(rad(at.lat)) / (512 * 2 ** map.getZoom()) * 70, 40, 250);
    const found = new Map();
    const measure = (list) => {
      for (const f of list) quiet(() => {
        const name = nameOf(f.properties || {});
        const g = f.geometry;
        if (!name || !g) return;
        const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
        for (const line of lines) {
          let a = null;
          for (const c of line) {
            const b = flat(at, { lng: c[0], lat: c[1] });
            if (a) {
              const d = nearest(a, b)[0];
              if (d < reach && d < (found.get(name) ?? Infinity)) found.set(name, d);
            }
            a = b;
          }
        }
      });
    };
    measure(features(map, 'transportation_name'));
    if (!found.size) quiet(() => {
      const p = map.project([at.lng, at.lat]);
      const layers = map.getLayersOrder().filter((id) => map.getLayer(id)?.sourceLayer === 'transportation_name');
      if (layers.length) measure(map.queryRenderedFeatures([[p.x - 70, p.y - 70], [p.x + 70, p.y + 70]], { layers }));
    });
    let best = '', d = Infinity;
    for (const [name, far] of found) if (far < d) { best = name; d = far; }
    // at a crossing the street you are already in stays, until another one is clearly nearer
    return found.has(current) && found.get(current) < d * 1.3 + 8 ? current : best;
  }

  function findArea(at) {
    for (const from of [map, mini]) {
      if (!from) continue;
      for (const f of features(from, 'place')) quiet(() => {
        const { class: kind } = f.properties, name = nameOf(f.properties);
        if (!name || !(kind in DISTRICT || kind in TOWN) || f.geometry?.type !== 'Point') return;
        const [lng, lat] = f.geometry.coordinates;
        const id = `${kind}|${name}|${lng.toFixed(2)}|${lat.toFixed(2)}`;
        seen.delete(id);
        seen.set(id, { name, kind, lng, lat });
      });
    }
    while (seen.size > 600) seen.delete(seen.keys().next().value);
    const pick = (kinds) => {
      let name = '', best = 1;
      for (const p of seen.values()) {
        if (!(p.kind in kinds)) continue;
        const share = metres(at, p) / kinds[p.kind];
        if (share < best) { best = share; name = p.name; }
      }
      return name;
    };
    return [...new Set([pick(DISTRICT), pick(TOWN)])].filter(Boolean).join(', ');
  }

  function look() {
    lookTimer = 0;
    looked = performance.now();
    if (clean || document.hidden) return;
    if (map.getZoom() < 13) { candidate = current = ''; hideCard(); return; }
    const at = me ? me.lngLat : map.getCenter();
    const name = findStreet(at);
    if (!name || name === current) { candidate = ''; return; }
    if (name !== candidate) { candidate = name; soon(); return; }    // seen twice in a row: it is true
    candidate = '';
    current = name;
    street.textContent = name;
    area.textContent = findArea(at);
    area.hidden = !area.textContent;
    card.classList.add('in');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideCard, SHOW);
  }

  function hideCard() {
    clearTimeout(hideTimer);
    card.classList.remove('in');
  }

  function soon() {
    if (lookTimer) return;
    lookTimer = setTimeout(() => quiet(look), Math.max(30, LOOK - (performance.now() - looked)));
  }

  /* ---------- controls ---------- */
  function resize() {
    if (mini && visible()) quiet(() => mini.resize());
    change();
  }

  function toggleSize() {
    box.classList.toggle('large');
    resize();
  }
  radar.addEventListener('click', toggleSize);
  radar.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    toggleSize();
  });

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'round';
  button.title = 'Radar';
  button.setAttribute('aria-label', 'Radar');
  button.innerHTML = quiet(() => svg('radar'), '') || '';
  document.getElementById('side')?.append(button);

  function showRadar() {
    box.hidden = !shown;
    button.classList.toggle('on', shown);
    button.setAttribute('aria-pressed', String(shown));
    if (!visible()) return;
    buildStyle();
    resize();
  }
  button.addEventListener('click', () => {
    shown = !shown;
    quiet(() => localStorage.setItem(KEY, shown ? '1' : '0'));
    showRadar();
  });

  /* ---------- what the others tell ---------- */
  map.on('move', () => { change(); soon(); });
  map.on('moveend', () => { change(); soon(); });
  map.on('idle', () => { if (!current) soon(); });
  window.addEventListener('resize', resize);

  app.on('style', () => { sources = null; restyle(); soon(); });
  app.on('me', (data) => {
    const lngLat = toLngLat(data?.lngLat);
    const now = performance.now();
    meGap = me ? now - meAt : 0;
    meAt = now;
    const before = me;
    me = lngLat ? { lngLat, heading: data.heading ?? NaN, speed: data.speed ?? 0 } : null;
    drawBars(!before || !me);
    change();
    soon();
  });
  app.on('route', (data) => {
    const points = (data?.points || []).filter((p) => toLngLat(p));
    route = null;
    if (points.length > 1) {
      const along = [0];
      for (let i = 1; i < points.length; i++) along.push(along[i - 1] + metres(toLngLat(points[i - 1]), toLngLat(points[i])));
      route = { points, along, end: toLngLat(points[points.length - 1]) };
    }
    drawRoute();
    drawBars(true);
    change();
  });
  app.on('place', (data) => { place = toLngLat(data?.lngLat); change(); });
  app.on('clean', (on) => {
    clean = !!on;
    root.classList.toggle('hud-clean', clean);
    if (clean) hideCard(); else showRadar();
  });

  showRadar();
  soon();
}
