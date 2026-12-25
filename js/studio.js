// The studio: styles, colours, look, saving and pictures.
import { PALETTES, makeStyle } from './style.js?v=5';
import { svg, addIcons } from './icons.js?v=5';

const HEX = /^#[0-9a-f]{6}$/i;
const STORE = 'neon-streets.styles';
const CREDIT = '© OpenStreetMap contributors';
const COLOUR_KEYS = ['bg', 'water', 'green', 'building', 'buildingTop', 'motorway', 'primary', 'secondary', 'minor', 'path', 'casing',
  'rail', 'route', 'label', 'halo', 'accent', 'accent2', 'text', 'soft', 'card'];
const FIELDS = [['bg', 'Ground'], ['water', 'Water'], ['green', 'Parks'], ['building', 'Buildings'],
  ['primary', 'Main roads'], ['minor', 'Streets'], ['route', 'Route'], ['label', 'Labels']];
// ratio: device pixels per CSS pixel; w / ratio and h / ratio must be whole numbers
const SIZES = {
  phone: { name: 'Phone', w: 1080, h: 2340, ratio: 2.5 },
  desktop: { name: 'Desktop', w: 2560, h: 1440, ratio: 2 },
  square: { name: 'Square', w: 2048, h: 2048, ratio: 2 },
  watch: { name: 'Watch', w: 408, h: 480, ratio: 1 },
};

/* ---------- colours ---------- */
let probe;
function toHex(colour) {
  if (HEX.test(colour)) return colour.toLowerCase();
  probe = probe || document.createElement('canvas').getContext('2d');
  probe.fillStyle = '#000000';
  probe.fillStyle = String(colour || '#000000');
  if (HEX.test(probe.fillStyle)) return probe.fillStyle;
  const n = (probe.fillStyle.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
  return rgbHex(n);
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbHex = (n) => '#' + n.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
function mix(a, b, t) {
  const x = rgb(toHex(a)), y = rgb(toHex(b));
  return rgbHex(x.map((v, i) => v + (y[i] - v) * t));
}
function light(colour) {
  const [r, g, b] = rgb(toHex(colour));
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
const clamp = (v, lo, hi, other) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : other);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const first = () => PALETTES.night || Object.values(PALETTES)[0];

// text, card and halo have to stay readable when the ground turns from dark to light or back
function contrast(palette, dark) {
  const from = dark ? first() : PALETTES.day || first();
  return { dark, text: from.text, soft: from.soft, card: from.card, label: from.label };
}

// one changed field gives the colours that belong to it
function derive(palette, key, value, streetsChosen) {
  const p = { [key]: value };
  const bg = key === 'bg' ? value : palette.bg;
  if (key === 'bg') {
    const dark = light(value) < 0.5;
    if (dark !== !!palette.dark) Object.assign(p, contrast(palette, dark));
    p.halo = value;
  } else if (key === 'building') {
    p.buildingTop = mix(value, '#ffffff', 0.22);
  } else if (key === 'primary') {
    p.motorway = mix(value, '#ffffff', 0.18);
    p.secondary = mix(value, bg, 0.35);
    p.casing = mix(value, '#000000', palette.dark ? 0.7 : 0.3);
    if (!streetsChosen) { p.minor = mix(value, bg, 0.65); p.path = mix(value, bg, 0.78); }
  } else if (key === 'minor') {
    p.path = mix(value, bg, 0.4);
  }
  return p;
}

// colours from outside (a link, the browser's storage): only known keys and plain hex values
function safePalette(raw, name) {
  if (!raw || typeof raw !== 'object') return null;
  const baseId = typeof raw.base === 'string' && has(PALETTES, raw.base) ? raw.base : first().id;
  const p = { ...PALETTES[baseId] || first() };
  const wasDark = !!p.dark;
  const picked = {};
  for (const k of COLOUR_KEYS) if (typeof raw[k] === 'string' && HEX.test(raw[k])) picked[k] = raw[k].toLowerCase();
  const dark = light(picked.bg || p.bg) < 0.5;
  if (dark !== wasDark) Object.assign(p, contrast(p, dark));
  return { ...p, ...picked, dark, id: 'own', name: name || 'My style', base: baseId };
}
function packPalette(p) {
  const out = { base: has(PALETTES, p.base) ? p.base : has(PALETTES, p.id) ? p.id : first().id };
  for (const k of COLOUR_KEYS) if (typeof p[k] === 'string' && HEX.test(p[k])) out[k] = p[k];
  return out;
}
function safeSettings(raw) {
  const s = {};
  if (!raw || typeof raw !== 'object') return s;
  for (const k of ['buildings', 'labels', 'icons']) if (typeof raw[k] === 'boolean') s[k] = raw[k];
  const height = clamp(raw.height, 0.3, 3), glow = clamp(raw.glow, 0, 1);
  if (height !== undefined) s.height = height;
  if (glow !== undefined) s.glow = glow;
  if (raw.lang === 'local' || raw.lang === 'en') s.lang = raw.lang;
  return s;
}

/* ---------- link ---------- */
function encode(data) {
  let text = '';
  for (const b of new TextEncoder().encode(JSON.stringify(data))) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decode(text) {
  const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
}
function makeLink(app) {
  const c = app.map.getCenter(), round = (v, n) => Number(v.toFixed(n));
  const data = {
    p: has(PALETTES, app.palette.id) ? app.palette.id : packPalette(app.palette),
    s: safeSettings(app.settings),
    v: [round(c.lng, 5), round(c.lat, 5), round(app.map.getZoom(), 2), round(app.map.getBearing(), 1), round(app.map.getPitch(), 1)],
  };
  return location.href.split('#')[0] + '#s=' + encode(data);
}

/** Applies a shared link (#s=...) if the address has one. Gives true when something was applied. */
export function readLink(app, hash = location.hash) {
  const m = /[#&]s=([\w-]{4,6000})(?:&|$)/.exec(hash);
  if (!m) return false;
  let data;
  try { data = decode(m[1]); } catch { return false; }
  if (!data || typeof data !== 'object') return false;
  const settings = safeSettings(data.s);
  if (Object.keys(settings).length) app.setSettings(settings);
  if (typeof data.p === 'string') { if (has(PALETTES, data.p)) app.setPalette(data.p); }
  else { const p = safePalette(data.p); if (p) app.setPalette(p); }
  if (Array.isArray(data.v) && !/[#&]at=/.test(hash)) {
    const now = app.map.getCenter(), v = data.v;
    app.map.jumpTo({
      center: [clamp(v[0], -180, 180, now.lng), clamp(v[1], -85, 85, now.lat)],
      zoom: clamp(v[2], 0, 20, app.map.getZoom()),
      bearing: clamp(v[3], -180, 180, 0),
      pitch: clamp(v[4], 0, app.map.getMaxPitch(), 0),
    });
  }
  return true;
}

/* ---------- small helpers ---------- */
const later = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older way below */ }
  const t = document.createElement('textarea');
  t.value = text;
  t.style.cssText = 'position:fixed;opacity:0';
  document.body.append(t);
  t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* not allowed */ }
  t.remove();
  return ok;
}
function loadSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE) || '[]');
    return Array.isArray(list) ? list.filter((s) => s && typeof s.name === 'string' && s.colours).slice(0, 60) : [];
  } catch { return []; }
}
function storeSaved(list) {
  try { localStorage.setItem(STORE, JSON.stringify(list)); return true; } catch { return false; }
}

function sketch(p) {
  const c = (k) => toHex(p[k]);
  const block = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${c('building')}"/>` +
    `<rect x="${x}" y="${y - 3}" width="${w}" height="${Math.max(4, h - 5)}" rx="1.5" fill="${c('buildingTop')}"/>`;
  return `<svg viewBox="0 0 96 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <rect width="96" height="64" fill="${c('bg')}"/>
    <path d="M0 50C22 42 36 60 58 54S84 48 96 53V64H0Z" fill="${c('water')}"/>
    <rect x="66" y="6" width="24" height="15" rx="4" fill="${c('green')}"/>
    <g fill="none" stroke="${c('minor')}" stroke-width="1.8"><path d="M0 13H62M14 0V46M46 0V52M62 0V54M62 38H96"/></g>
    <path d="M0 27H96M30 0V52" fill="none" stroke="${c('casing')}" stroke-width="6"/>
    <path d="M0 27H96M30 0V52" fill="none" stroke="${c('primary')}" stroke-width="3.4"/>
    ${block(3, 6, 8, 5)}${block(18, 5, 8, 6)}${block(35, 5, 8, 6)}${block(50, 6, 8, 5)}${block(18, 18, 8, 5)}${block(35, 18, 8, 5)}
    ${block(3, 35, 8, 9)}${block(18, 35, 8, 9)}${block(35, 35, 8, 10)}${block(50, 35, 9, 11)}${block(68, 42, 11, 6)}${block(83, 42, 9, 6)}
    <path d="M30 48V27H78" fill="none" stroke="${c('route')}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="78" cy="27" r="3.6" fill="${c('accent')}" stroke="${c('bg')}" stroke-width="1.4"/></svg>`;
}

/* ---------- picture ---------- */
function cityName(app, chosen) {
  const rank = { city: 0, town: 1, village: 2, suburb: 3 };
  const mid = app.map.getCenter();
  let best = null;
  try {
    for (const [id, source] of Object.entries(app.map.getStyle().sources)) {
      if (source.type !== 'vector') continue;
      for (const f of app.map.querySourceFeatures(id, { sourceLayer: 'place' })) {
        const p = f.properties, g = f.geometry;
        if (!(p.class in rank) || g.type !== 'Point') continue;
        const name = app.settings.lang === 'en' ? p['name:en'] || p.name_en || p['name:latin'] || p.name : p.name || p['name:latin'];
        if (!name) continue;
        const score = rank[p.class] * 1000 + Math.hypot(g.coordinates[0] - mid.lng, g.coordinates[1] - mid.lat);
        if (!best || score < best.score) best = { name, score };
      }
    }
  } catch { /* the map is still loading */ }
  return best ? best.name : chosen && chosen.name ? chosen.name : '';
}
function coordinates({ lng, lat }) {
  return `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? 'S' : 'N'}   ${Math.abs(lng).toFixed(4)}° ${lng < 0 ? 'W' : 'E'}`;
}
function pictureStyle(app) {
  // the live style also holds the route; layers that only live in this page are left out
  try {
    const s = app.map.getStyle();
    if (!s || !s.layers || !s.layers.length) throw new Error('no style');
    const gone = Object.keys(s.sources).filter((k) => ['canvas', 'video'].includes(s.sources[k].type));
    s.layers = s.layers.filter((l) => l.type !== 'custom' && !gone.includes(l.source));
    gone.forEach((k) => delete s.sources[k]);
    return s;
  } catch { return makeStyle(app.palette, app.settings); }
}
function drawOver(ctx, W, H, palette, { title, vignette, at }) {
  const bg = rgb(toHex(palette.bg)).join(','), text = toHex(palette.text), unit = Math.min(W, H);
  const font = (weight, px) => `${weight} ${px}px Inter, system-ui, sans-serif`;
  if (vignette) {
    const g = ctx.createRadialGradient(W / 2, H / 2, unit * 0.35, W / 2, H / 2, Math.hypot(W, H) / 2);
    g.addColorStop(0, `rgba(${bg},0)`);
    g.addColorStop(1, `rgba(${bg},.85)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (title !== null) {
    const g = ctx.createLinearGradient(0, H * 0.62, 0, H);
    g.addColorStop(0, `rgba(${bg},0)`);
    g.addColorStop(0.55, `rgba(${bg},.82)`);
    g.addColorStop(1, `rgba(${bg},.95)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = text;
    const small = Math.max(13, unit * 0.026);
    if (title) {
      let px = unit * 0.115;
      ctx.font = font(800, px);
      const wide = ctx.measureText(title).width;
      if (wide > W * 0.86) px *= (W * 0.86) / wide;
      ctx.font = font(800, px);
      ctx.fillText(title, W / 2, H * 0.875);
      ctx.font = font(500, small);
      ctx.globalAlpha = 0.75;
      ctx.fillText(coordinates(at), W / 2, H * 0.875 + px * 0.55 + small * 1.1);
    } else {
      ctx.font = font(600, small * 1.3);
      ctx.fillText(coordinates(at), W / 2, H * 0.9);
    }
    ctx.globalAlpha = 1;
  }
  const px = Math.max(11, unit * 0.0135), edge = px * 0.9;
  ctx.font = font(500, px);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  const w = ctx.measureText(CREDIT).width;
  ctx.fillStyle = `rgba(${bg},.6)`;
  ctx.fillRect(W - w - edge * 2, H - px - edge * 1.6, w + edge * 2, px + edge * 1.6);
  ctx.fillStyle = text;
  ctx.fillText(CREDIT, W - edge, H - edge);
}
async function renderPicture(app, size, options, progress) {
  const { w: W, h: H, ratio } = size, w = W / ratio, h = H / ratio;
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.inert = true;
  box.style.cssText = `position:fixed;left:-20000px;top:0;width:${w}px;height:${h}px;pointer-events:none`;
  document.body.append(box);
  let map, timer, ticker;
  try {
    const main = app.map, view = main.getContainer(), at = main.getCenter(), palette = app.palette;
    const zoom = main.getZoom() + Math.log2(Math.sqrt((w * h) / Math.max(1, view.clientWidth * view.clientHeight)));
    await new Promise((done, fail) => {
      timer = setTimeout(() => fail(new Error('time')), 25000);
      map = new maplibregl.Map({
        container: box, style: pictureStyle(app), center: at, zoom: Math.max(0, Math.min(22, zoom)),
        bearing: main.getBearing(), pitch: main.getPitch(), maxPitch: main.getMaxPitch(), pixelRatio: ratio,
        canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
        attributionControl: false, interactive: false, trackResize: false, fadeDuration: 0,
      });
      map.on('error', () => { /* a missing tile must not stop the picture */ });
      map.once('style.load', () => {
        try { addIcons(map, palette); } catch { /* icons are extra */ }
        map.once('idle', done);
        map.triggerRepaint();
      });
      let shown = 0;
      ticker = setInterval(() => { shown += (92 - shown) * 0.07; progress(Math.round(shown)); }, 200);
    });
    try { await Promise.all([document.fonts.load('800 80px Inter'), document.fonts.load('500 20px Inter')]); } catch { /* system font */ }
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.fillStyle = toHex(palette.bg);
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(map.getCanvas(), 0, 0, W, H);
    drawOver(ctx, W, H, palette, { ...options, at });
    progress(100);
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    if (!blob) throw new Error('empty');
    return blob;
  } finally {
    clearTimeout(timer);
    clearInterval(ticker);
    try { if (map) map.remove(); } catch { /* already gone */ }
    box.remove();
  }
}

/* ---------- panel ---------- */
const toggle = (id, label) => `<label class="st-row"><span>${label}</span><input type="checkbox" role="switch" class="st-switch" id="st-${id}"></label>`;
const slider = (id, label, min, max) => `<label class="st-slide" for="st-${id}"><span>${label}</span><output id="st-${id}-out" for="st-${id}"></output>
  <input type="range" id="st-${id}" min="${min}" max="${max}" step="0.05"></label>`;
const section = (id, name, body) => `<section class="st-part" id="st-part-${id}" tabindex="-1" aria-labelledby="st-h-${id}"><h3 id="st-h-${id}">${name}</h3>${body}</section>`;

export function startStudio(app) {
  const root = document.getElementById('studio'), side = document.getElementById('side');
  if (!root || !side) return;
  let place = null, streetsChosen = false, saved = loadSaved(), busy = false, opener = null, size = 'phone', titleTyped = false;

  root.innerHTML = `<div class="card st-card" role="dialog" aria-label="Map studio">
    <div class="st-head"><i class="st-grab" aria-hidden="true"></i><h2>Studio</h2>
      <button type="button" class="st-close" aria-label="Close studio">${svg('close')}</button></div>
    <div class="st-body">
      ${section('style', 'Style', '<div class="st-styles"></div>')}
      ${section('colours', 'Colours', `<div class="st-colours">${FIELDS.map(([k, n]) =>
        `<label class="st-colour"><input type="color" data-key="${k}"><span>${n}</span></label>`).join('')}</div>`)}
      ${section('look', 'Look', toggle('buildings', '3D buildings') + toggle('labels', 'Labels') + toggle('icons', 'Icons') +
        slider('height', 'Building height', 0.3, 3) + slider('glow', 'Glow', 0, 1) +
        `<div class="st-row"><span id="st-lang">Names</span><div class="st-seg" role="group" aria-labelledby="st-lang">
          <button type="button" data-lang="local">Local</button><button type="button" data-lang="en">English</button></div></div>
        <button type="button" class="st-button" id="st-reset">Reset tilt and rotation</button>`)}
      ${section('save', 'Save', `<form class="st-save"><input type="text" id="st-name" maxlength="30" placeholder="Name" aria-label="Name of my style" autocomplete="off">
          <button type="submit" class="st-button">Save</button></form>
        <ul class="st-saved" aria-label="My styles"></ul>
        <div class="st-two"><button type="button" class="st-button" id="st-link">Copy link</button>
        <button type="button" class="st-button" id="st-json">Download style</button></div>`)}
      ${section('picture', 'Picture', `<div class="st-sizes" role="group" aria-label="Picture size">${Object.entries(SIZES).map(([id, s]) =>
        `<button type="button" data-size="${id}"><i style="--r:${s.w / s.h}" aria-hidden="true"></i><b>${s.name}</b><small>${s.w} × ${s.h}</small></button>`).join('')}</div>
        ${toggle('title', 'Title')}<input type="text" id="st-title-text" maxlength="40" placeholder="City" aria-label="Title text" autocomplete="off">
        ${toggle('vignette', 'Dark edges')}
        <button type="button" class="primary st-make"><span aria-live="polite">Save picture</span></button>`)}
    </div></div>`;
  const $ = (q) => root.querySelector(q), $$ = (q) => [...root.querySelectorAll(q)];
  const card = $('.st-card'), body = $('.st-body');
  $('#st-title').checked = true;
  $('#st-vignette').checked = true;

  /* buttons at the side */
  const sideButton = (icon, label) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'round';
    b.innerHTML = svg(icon);
    b.setAttribute('aria-label', label);
    b.title = label;
    b.setAttribute('aria-controls', 'studio');
    b.setAttribute('aria-expanded', 'false');
    side.append(b);
    return b;
  };
  const paletteButton = sideButton('palette', 'Studio'), cameraButton = sideButton('camera', 'Picture');

  const isOpen = () => root.classList.contains('open');
  function open(from, part) {
    opener = from;
    root.hidden = false;
    root.inert = false;
    root.classList.add('open');
    paletteButton.classList.add('on');
    [paletteButton, cameraButton].forEach((b) => b.setAttribute('aria-expanded', 'true'));
    sync();
    if (part) {
      const el = $('#st-part-' + part);
      body.scrollTop = el.offsetTop - body.offsetTop;
      el.focus({ preventScroll: true });
    } else {
      body.scrollTop = 0;
      $('.st-close').focus({ preventScroll: true });
    }
  }
  function close() {
    if (!isOpen()) return;
    const inside = root.contains(document.activeElement);
    root.classList.remove('open');
    root.inert = true;
    card.style.transform = '';
    paletteButton.classList.remove('on');
    [paletteButton, cameraButton].forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (inside && opener) opener.focus({ preventScroll: true });
  }
  root.hidden = false;
  root.inert = true;
  paletteButton.onclick = () => (isOpen() ? close() : open(paletteButton));
  cameraButton.onclick = () => open(cameraButton, 'picture');
  $('.st-close').onclick = close;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); close(); } });

  /* pull the sheet down on a phone */
  const head = $('.st-head');
  let from = null;
  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || !matchMedia('(max-width: 599px)').matches) return;
    from = e.clientY;
    head.setPointerCapture(e.pointerId);
    card.style.transition = 'none';
  });
  head.addEventListener('pointermove', (e) => { if (from !== null) card.style.transform = `translateY(${Math.max(0, e.clientY - from)}px)`; });
  const drop = (e) => {
    if (from === null) return;
    const far = e.type === 'pointerup' && e.clientY - from > 90;
    from = null;
    card.style.transition = '';
    card.style.transform = '';
    if (far) close();
  };
  head.addEventListener('pointerup', drop);
  head.addEventListener('pointercancel', drop);

  /* style */
  const styles = $('.st-styles');
  for (const [id, p] of Object.entries(PALETTES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'st-style';
    b.dataset.id = id;
    b.innerHTML = sketch(p) + '<span></span>';
    b.lastElementChild.textContent = p.name || id;
    b.onclick = () => { streetsChosen = false; pending = {}; app.setPalette(id); sync(); };
    styles.append(b);
  }

  /* colours */
  let pending = {};
  const applyColours = later(() => {
    if (!Object.keys(pending).length) return;
    const now = app.palette, base = has(PALETTES, now.id) ? now.id : now.base;
    let next = { ...now };
    for (const [k, v] of Object.entries(pending)) next = { ...next, ...derive(next, k, v, streetsChosen) };
    pending = {};
    app.setPalette({ ...next, id: 'own', name: 'My style', base });
    sync();
  }, 120);
  $$('.st-colour input').forEach((input) => input.addEventListener('input', () => {
    if (input.dataset.key === 'minor') streetsChosen = true;
    pending[input.dataset.key] = input.value;
    applyColours();
  }));

  /* look */
  for (const k of ['buildings', 'labels', 'icons']) $('#st-' + k).onchange = (e) => app.setSettings({ [k]: e.target.checked });
  const shown = { height: (v) => v.toFixed(1) + '×', glow: (v) => Math.round(v * 100) + ' %' };
  for (const k of ['height', 'glow']) {
    const apply = later((v) => app.setSettings({ [k]: v }), 120);
    $('#st-' + k).oninput = (e) => { const v = Number(e.target.value); $(`#st-${k}-out`).textContent = shown[k](v); apply(v); };
  }
  $$('[data-lang]').forEach((b) => { b.onclick = () => { app.setSettings({ lang: b.dataset.lang }); sync(); }; });
  $('#st-reset').onclick = () => app.map.easeTo({ pitch: 0, bearing: 0, duration: 600 });

  /* save */
  function listSaved() {
    const ul = $('.st-saved');
    ul.replaceChildren(...saved.map((s) => {
      const li = document.createElement('li'), use = document.createElement('button'), del = document.createElement('button');
      const p = safePalette(s.colours, s.name);
      use.type = del.type = 'button';
      use.className = 'st-use';
      use.innerHTML = sketch(p) + '<span></span>';
      use.lastElementChild.textContent = s.name;
      use.setAttribute('aria-label', 'Use ' + s.name);
      use.onclick = () => { streetsChosen = true; pending = {}; app.setPalette(p); sync(); };
      del.className = 'st-del';
      del.innerHTML = svg('close');
      del.setAttribute('aria-label', 'Delete ' + s.name);
      del.onclick = () => { saved = saved.filter((x) => x !== s); storeSaved(saved); listSaved(); $('#st-name').focus(); };
      li.append(use, del);
      return li;
    }));
    ul.hidden = !saved.length;
  }
  $('.st-save').onsubmit = (e) => {
    e.preventDefault();
    const name = $('#st-name').value.trim() || 'My style ' + (saved.length + 1);
    saved = [{ name, colours: packPalette(app.palette) }, ...saved.filter((s) => s.name !== name)].slice(0, 60);
    app.toast(storeSaved(saved) ? 'Saved' : 'This browser does not allow saving');
    $('#st-name').value = '';
    listSaved();
  };
  $('#st-link').onclick = async () => {
    const link = makeLink(app);
    try { history.replaceState(history.state, '', link); } catch { /* the link still gets copied */ }
    app.toast((await copy(link)) ? 'Link copied' : 'Copy the link from the address bar');
  };
  $('#st-json').onclick = () => {
    const text = JSON.stringify(makeStyle(app.palette, app.settings), null, 2);
    download(new Blob([text], { type: 'application/json' }), `neon-streets-${app.palette.id}.json`);
  };

  /* picture */
  const titleText = $('#st-title-text'), make = $('.st-make'), makeText = make.querySelector('span');
  titleText.oninput = () => { titleTyped = titleText.value.trim() !== ''; };
  $('#st-title').onchange = (e) => { titleText.hidden = !e.target.checked; };
  $$('[data-size]').forEach((b) => { b.onclick = () => { size = b.dataset.size; sync(); }; });
  make.onclick = async () => {
    if (busy) return;
    busy = true;
    make.setAttribute('aria-busy', 'true');
    makeText.textContent = 'Drawing…';
    const title = $('#st-title').checked ? titleText.value.trim() : null;
    try {
      const blob = await renderPicture(app, SIZES[size], { title, vignette: $('#st-vignette').checked },
        (n) => make.style.setProperty('--done', n + '%'));
      download(blob, `neon-streets-${size}.png`);
      app.toast('Picture saved');
    } catch (e) {
      console.warn('Picture failed:', e);
      app.toast(e && e.message === 'time' ? 'The map took too long. Please try again.' : 'The picture did not work. Try a smaller size.');
    } finally {
      busy = false;
      make.removeAttribute('aria-busy');
      make.style.removeProperty('--done');
      makeText.textContent = 'Save picture';
    }
  };

  /* keep the panel in step with the app */
  function sync() {
    const p = app.palette, s = app.settings;
    if (!p || !s) return;
    $$('.st-style').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === p.id)));
    $$('.st-colour input').forEach((i) => { if (!(i.dataset.key in pending)) i.value = toHex(p[i.dataset.key]); });
    for (const k of ['buildings', 'labels', 'icons']) $('#st-' + k).checked = !!s[k];
    for (const k of ['height', 'glow']) {
      const input = $('#st-' + k);
      if (document.activeElement !== input) input.value = s[k];
      $(`#st-${k}-out`).textContent = shown[k](Number(input.value));
    }
    $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === s.lang)));
    $$('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === size)));
    if (!titleTyped && document.activeElement !== titleText) titleText.value = String(cityName(app, place) || '').replace(/[\u1800-\u18af\u202f\u200c\u200d]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  app.on('palette', sync);
  app.on('settings', sync);
  app.on('place', (p) => { place = p || null; });
  app.map.on('moveend', () => { if (isOpen()) sync(); });
  listSaved();
  sync();
}
