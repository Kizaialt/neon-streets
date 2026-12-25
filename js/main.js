// Holds the parts together: the map, the current colours, the events between the parts. The rules are in CONTRACT.md.
import { PALETTES, makeStyle } from './style.js?v=6';
import { addIcons, svg } from './icons.js?v=6';

const $ = (id) => document.getElementById(id);
const PLACES = [['Ulaanbaatar', 106.9176, 47.9185, 15.2, 60, -18], ['Tokyo', 139.7005, 35.6595, 15.4, 62, 30], ['New York', -73.9857, 40.7484, 14.8, 62, 28],
  ['Miami', -80.1918, 25.7743, 14.8, 60, -30], ['Paris', 2.2945, 48.8584, 15.1, 60, 40], ['Dubai', 55.2744, 25.1972, 14.9, 62, -40], ['Seoul', 126.978, 37.5665, 15, 60, 10],
  ['London', -0.0877, 51.5079, 14.9, 60, -20], ['Hong Kong', 114.1588, 22.2826, 15, 62, 150], ['São Paulo', -46.6388, -23.5489, 15, 60, 0]];
const listeners = {};
const kept = (() => { try { return JSON.parse(localStorage.getItem('neon-look')) || {}; } catch (e) { return {}; } })();

const app = {
  palette: PALETTES[kept.palette] || PALETTES.night,
  settings: { buildings: true, height: 1, labels: true, icons: true, glow: 0.6, lang: 'local', ...(kept.settings || {}) },
  on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
  emit(name, data) { for (const fn of listeners[name] || []) { try { fn(data); } catch (e) { console.error(name, e); } } },
  toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(app.toastTimer); app.toastTimer = setTimeout(() => t.classList.remove('on'), 3200); },
  setPalette(p) { app.palette = typeof p === 'string' ? PALETTES[p] || app.palette : p; dress(); app.emit('palette', app.palette); restyle(); },
  setSettings(patch) { Object.assign(app.settings, patch); app.emit('settings', app.settings); restyle(); },
};

function dress() {
  const p = app.palette, root = document.documentElement.style;
  const set = { bg: p.bg, card: p.card, text: p.text, soft: p.soft, accent: p.accent, accent2: p.accent2, line: p.dark === false ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.12)' };
  for (const k in set) if (set[k]) root.setProperty('--' + k, set[k]);
  document.querySelector('meta[name=theme-color]').content = p.bg;
  try { localStorage.setItem('neon-look', JSON.stringify({ palette: PALETTES[p.id] ? p.id : undefined, settings: app.settings })); } catch (e) { /* private window */ }
}

let restyling;
function restyle() { clearTimeout(restyling); restyling = setTimeout(() => { dress(); app.map.setStyle(makeStyle(app.palette, app.settings), { diff: false }); }, 60); }

function button(icon, label, press) {
  const b = document.createElement('button');
  b.className = 'round'; b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.innerHTML = svg(icon);
  b.onclick = press; $('side').append(b);
  return b;
}

dress();
const hash = globalThis.neonHash = location.hash;                    // as it came: the map writes its own view into it at once
const linked = hash.length > 1;                // somebody shared a view: stay there
const first = PLACES[0];
app.map = new maplibregl.Map({
  container: 'map', style: makeStyle(app.palette, app.settings), center: [first[1], first[2]], zoom: first[3] - 1.4, pitch: 30, bearing: first[5] - 25,
  hash: 'at', maxPitch: 75, attributionControl: false, canvasContextAttributes: { antialias: true },
});
window.neon = app;
const map = app.map;
let styled = false, started = false;          // the parts hear of the style once both are there
map.on('style.load', () => { styled = true; addIcons(map, app.palette); if (started) app.emit('style'); });
map.on('styleimagemissing', (e) => { if (!map.hasImage(e.id)) map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
map.on('error', (e) => { if (e && e.error && !/AbortError/.test(e.error.name)) console.warn(e.error.message); });

// Each part comes on its own and is asked for again if the network lost it: the map runs without it
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
async function part(name) {
  for (let i = 0; i < 4; i++) {
    try { return await import(`./${name}.js?v=6${i ? '&again=' + i : ''}`); } catch (e) { if (i === 3) console.error(name, e); else await pause(400 * (i + 1)); }
  }
  return {};
}
const [hud, travel, studio, homes] = await Promise.all(['hud', 'travel', 'studio', 'homes'].map(part));
for (const start of [hud.startHud, travel.startTravel, studio.startStudio, homes.startHomes]) { if (start) try { start(app); } catch (e) { console.error(e); } }

let city = 0;
button('compass', 'Next city', () => {
  city = (city + 1) % PLACES.length;
  const [name, lng, lat, zoom, pitch, bearing] = PLACES[city];
  app.toast(name);
  map.flyTo({ center: [lng, lat], zoom, pitch, bearing, duration: 5200, curve: 1.5, essential: true });
});
app.on('clean', (yes) => document.body.classList.toggle('clean', !!yes));
addEventListener('keydown', (e) => { if (e.key === 'h' && !/INPUT|TEXTAREA/.test(e.target.tagName)) app.emit('clean', !document.body.classList.contains('clean')); });

let opened = false;
const open = () => {
  if (opened) return;
  opened = true;
  const cover = $('start');
  cover.classList.add('off');
  setTimeout(() => cover.remove(), 900);
  if (!linked) map.flyTo({ zoom: first[3], pitch: first[4], bearing: first[5], duration: 3800, essential: true });
};
started = true;
if (styled) app.emit('style');
if (map.loaded()) open(); else map.once('load', open);
setTimeout(open, 6000);
try { if (studio.readLink) studio.readLink(app, hash); } catch (e) { console.warn(e); }
