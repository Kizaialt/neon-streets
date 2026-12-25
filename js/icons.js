// Map badges and interface signs. Original drawings, all made from plain paths.
// Badge glyphs live on a grid with 0,0 in the middle of the badge; the badge itself has radius 13.

const WHITE = '#FFFFFF';
const DARK = '#0C0816';
const PURPLE = '#9B5CFF';
const RATIO = 2;
const BADGE = 26;
const ROOM = 34; // badge plus room for the shadow

const star = (r, y = 0) => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(2)} ${(y + Math.sin(a) * q).toFixed(2)}`;
  }
  return d + 'Z';
};

// draw: [what, shape, width]. f = fill, s = stroke, o = circle [x, y, r]; a leading "-" cuts it out in the badge colour.
const GLYPHS = {
  hospital: { color: '#F0283C', letter: 'H' },
  police: { color: '#2F6BFF', draw: [
    ['f', 'M0 -7.2L6.2 -5V0C6.2 3.7 3.8 6 0 7.2C-3.8 6 -6.2 3.7 -6.2 0V-5Z'],
    ['-f', star(4, -0.1)]] },
  fuel: { color: '#F7F7FB', ink: '#15131F', draw: [
    ['f', 'M-5 -6.5H0.6Q1.6 -6.5 1.6 -5.5V6.5H-6V-5.5Q-6 -6.5 -5 -6.5Z'],
    ['-f', 'M-4.3 -4.7H-0.1V-1.2H-4.3Z'],
    ['s', 'M1.6 0.5H2.5Q3.5 0.5 3.5 1.6V3.4Q3.5 4.6 4.45 4.6Q5.4 4.6 5.4 3.4V-2.4L3.2 -4.7', 1.3]] },
  bus: { color: '#1E7BFF', draw: [
    ['f', 'M-4.2 -6.5H4.2Q5.8 -6.5 5.8 -4.9V4.9H-5.8V-4.9Q-5.8 -6.5 -4.2 -6.5Z'],
    ['f', 'M-4.9 4.5H-2.3V6.5H-4.9ZM2.3 4.5H4.9V6.5H2.3Z'],
    ['-f', 'M-4.2 -4.4H4.2V0.4H-4.2Z'],
    ['-o', [-3.2, 2.7, 1]], ['-o', [3.2, 2.7, 1]]] },
  pharmacy: { color: '#17A84B', draw: [
    ['f', 'M-2.2 -6.4H2.2V-2.2H6.4V2.2H2.2V6.4H-2.2V2.2H-6.4V-2.2H-2.2Z']] },
  shop: { color: '#00A99D', draw: [
    ['s', 'M-6.6 -5.2H-5L-3 2.4H4.6L6.3 -3H-4.4', 1.6],
    ['f', 'M-4.4 -3H6.3L4.6 2.4H-3Z'],
    ['o', [-2, 5, 1.4]], ['o', [3.6, 5, 1.4]]] },
  bank: { color: '#FFC53D', ink: '#2B1D00', draw: [
    ['f', 'M-6 -4.7H6Q7.2 -4.7 7.2 -3.5V3.5Q7.2 4.7 6 4.7H-6Q-7.2 4.7 -7.2 3.5V-3.5Q-7.2 -4.7 -6 -4.7Z'],
    ['-o', [0, 0, 2.4]], ['-o', [-4.9, 0, 0.9]], ['-o', [4.9, 0, 0.9]]] },
  cafe: { color: '#E87A0C', at: [-0.55, 0.75], draw: [
    ['f', 'M-5.6 -2.6H3.4V2.4Q3.4 5.2 0.6 5.2H-2.8Q-5.6 5.2 -5.6 2.4Z'],
    ['s', 'M3.4 -1.2H4.4Q6 -1.2 6 0.6Q6 2.4 4.4 2.4H3.4', 1.4],
    ['s', 'M-2.9 -6V-4.6M0.7 -6V-4.6', 1.4]] },
  restaurant: { color: '#F4511E', at: [0.1, 0], draw: [
    ['s', 'M-5 -5.9V-2.6Q-5 -0.8 -3.1 -0.8Q-1.2 -0.8 -1.2 -2.6V-5.9M-3.1 -5.9V5.9', 1.3],
    ['s', 'M4.3 -5.8V5.8', 1.6],
    ['f', 'M5.1 -6.6Q1.8 -4.8 1.8 1.2H5.1Z']] },
  bar: { color: '#FF4FA3', at: [0, -0.35], draw: [
    ['f', 'M-6.2 -5.65H6.2L0 1.6Z'],
    ['s', 'M0 0V5.6M-3.2 5.6H3.2', 1.5]] },
  park: { color: '#2FA84F', draw: [
    ['o', [0, -3.2, 3.6]], ['o', [-2.8, -0.2, 3]], ['o', [2.8, -0.2, 3]],
    ['s', 'M0 1V5.9', 1.8]] },
  hotel: { color: '#8B4DFF', draw: [
    ['s', 'M-6.6 -4.5V4.5M-6.6 2H6.6V4.5', 1.6],
    ['f', 'M-1.6 -2.6H4Q7.4 -2.6 7.4 0.8V2.6H-1.6Z'],
    ['o', [-3.9, -0.7, 1.7]]] },
  school: { color: '#4B4DED', draw: [
    ['f', 'M0 -5.2L7.6 -1.6L0 2L-7.6 -1.6Z'],
    ['f', 'M-4.2 1.3L0 3.3L4.2 1.3V3.7Q0 6.7 -4.2 3.7Z'],
    ['s', 'M6.5 -1.4V3.4', 1.2]] },
  airport: { color: '#1C9BEF', draw: [
    ['f', 'M0 -7Q1.3 -7 1.3 -4.8V-1.9L6.8 1.7V3.4L1.3 1.6V4.4L3.1 5.8V7L0 6.1L-3.1 7V5.8L-1.3 4.4V1.6L-6.8 3.4V1.7L-1.3 -1.9V-4.8Q-1.3 -7 0 -7Z']] },
  museum: { color: '#7A3FC4', draw: [
    ['f', 'M0 -6.4L6.6 -2.9V-1.8H-6.6V-2.9Z'],
    ['f', 'M-5.3 -1H-3.5V3.6H-5.3ZM-0.9 -1H0.9V3.6H-0.9ZM3.5 -1H5.3V3.6H3.5Z'],
    ['f', 'M-6.6 4.4H6.6V6.4H-6.6Z']] },
  cinema: { color: '#D81BC0', draw: [
    ['f', 'M-6 -5.2H6Q7 -5.2 7 -4.2V4.2Q7 5.2 6 5.2H-6Q-7 5.2 -7 4.2V-4.2Q-7 -5.2 -6 -5.2Z'],
    ['-f', 'M-5.7 -3.8H-4.3V-2.4H-5.7ZM-5.7 -0.7H-4.3V0.7H-5.7ZM-5.7 2.4H-4.3V3.8H-5.7Z'],
    ['-f', 'M4.3 -3.8H5.7V-2.4H4.3ZM4.3 -0.7H5.7V0.7H4.3ZM4.3 2.4H5.7V3.8H4.3Z'],
    ['-f', 'M-1.8 -2.8L2.8 0L-1.8 2.8Z']] },
  gym: { color: '#B8F23C', ink: '#17240A', draw: [
    ['f', 'M-5.1 -4.7H-2.7V4.7H-5.1ZM2.7 -4.7H5.1V4.7H2.7Z'],
    ['f', 'M-7.4 -2.7H-5.7V2.7H-7.4ZM5.7 -2.7H7.4V2.7H5.7Z'],
    ['f', 'M-3 -1.1H3V1.1H-3Z']] },
  worship: { color: '#F6E7C4', ink: '#3A2A12', at: [0, 0.3], draw: [
    ['f', 'M-5.4 6.4V-0.6Q-5.4 -4.4 0 -7Q5.4 -4.4 5.4 -0.6V6.4Z'],
    ['-f', 'M-2.3 6.4V1.4Q-2.3 -0.9 0 -2.2Q2.3 -0.9 2.3 1.4V6.4Z']] },
  other: { color: '#B79CFF', ink: '#2A1B52', draw: [['o', [0, 0, 3.8]]] },
};

export const KINDS = Object.keys(GLYPHS);

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function disc(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

function drawGlyph(c, glyph) {
  const ink = glyph.ink || WHITE;
  c.save();
  if (glyph.letter) {
    // Centred on the letter's own outline, whatever font the device has.
    c.font = '900 16px Inter, system-ui, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillStyle = ink;
    const m = c.measureText(glyph.letter);
    c.fillText(glyph.letter,
      (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
      (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  } else {
    if (glyph.at) c.translate(glyph.at[0], glyph.at[1]);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const [op, shape, width] of glyph.draw) {
      const cut = op[0] === '-';
      const what = cut ? op[1] : op;
      const color = cut ? glyph.color : ink;
      if (what === 'o') {
        disc(c, shape[0], shape[1], shape[2], color);
      } else if (what === 's') {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke(new Path2D(shape));
      } else {
        c.fillStyle = color;
        c.fill(new Path2D(shape));
      }
    }
  }
  c.restore();
}

// A badge in the middle of a canvas of `px` pixels; `unit` is how many pixels one grid step takes.
function drawBadge(kind, px, unit, palette, shadow) {
  const glyph = GLYPHS[kind] || GLYPHS.other;
  const light = !!palette && palette.dark === false;
  const canvas = makeCanvas(px, px);
  const c = canvas.getContext('2d');
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(unit, unit);
  c.save();
  if (shadow) {
    c.shadowColor = light ? 'rgba(20,12,40,0.38)' : 'rgba(0,0,0,0.6)';
    c.shadowBlur = 3 * unit;
    c.shadowOffsetY = 0.8 * unit;
  }
  disc(c, 0, 0, 13, light ? WHITE : DARK);
  c.restore();
  disc(c, 0, 0, 11.3, glyph.color);
  if (light) { // a hairline, so the white and cream badges keep their edge inside the white outline
    c.beginPath();
    c.arc(0, 0, 11.2, 0, Math.PI * 2);
    c.lineWidth = 0.5;
    c.strokeStyle = 'rgba(20,12,40,0.2)';
    c.stroke();
  }
  drawGlyph(c, glyph);
  return canvas;
}

// The owner's arrow: 44 x 44, points up, turns around its own middle.
function drawMe(palette) {
  const canvas = makeCanvas(44 * RATIO, 44 * RATIO);
  const c = canvas.getContext('2d');
  const arrow = new Path2D('M0 -12.5L9.9 10.5Q10.5 12.5 8.6 11.8L0 7.8L-8.6 11.8Q-10.5 12.5 -9.9 10.5Z');
  c.scale(RATIO, RATIO);
  c.translate(22, 22);
  c.lineJoin = 'round';
  c.save();
  c.shadowColor = (palette && palette.accent) || PURPLE;
  c.shadowBlur = 7 * RATIO;
  c.strokeStyle = DARK;
  c.lineWidth = 4;
  c.stroke(arrow);
  c.stroke(arrow);
  c.restore();
  c.strokeStyle = DARK;
  c.lineWidth = 4;
  c.stroke(arrow);
  c.fillStyle = WHITE;
  c.fill(arrow);
  return canvas;
}

// The destination: 44 x 44, the tip of the pin is the middle of the bottom edge.
function drawFlag() {
  const canvas = makeCanvas(44 * RATIO, 44 * RATIO);
  const c = canvas.getContext('2d');
  const pin = new Path2D('M20.4 6H23.6V37L22 42.4L20.4 37Z');
  const cloth = new Path2D('M23.6 6.2H39.4L35.6 12.6L39.4 19H23.6Z');
  c.scale(RATIO, RATIO);
  c.lineJoin = 'round';
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)';
  c.shadowBlur = 3 * RATIO;
  c.strokeStyle = DARK;
  c.lineWidth = 3;
  c.stroke(cloth);
  c.stroke(pin);
  c.restore();
  disc(c, 22, 5.4, 4.1, DARK);
  c.fillStyle = PURPLE;
  c.fill(cloth);
  c.fillStyle = WHITE;
  c.fill(pin);
  disc(c, 22, 5.4, 2.7, WHITE);
  return canvas;
}

let cacheKey = '';
let cache = null;

function images(palette) {
  const key = `${!!palette && palette.dark === false}|${(palette && palette.accent) || ''}`;
  if (cache && key === cacheKey) return cache;
  const pixels = (canvas) => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const made = {};
  for (const kind of KINDS) {
    made[`poi-${kind}`] = pixels(drawBadge(kind, ROOM * RATIO, RATIO, palette, true));
  }
  made.me = pixels(drawMe(palette));
  made.flag = pixels(drawFlag());
  cache = made;
  cacheKey = key;
  return made;
}

/** Puts every image on the map, in place of the old ones. Call it after each style load; calling it often is fine. */
export function addIcons(map, palette) {
  if (!map) return;
  for (const [id, data] of Object.entries(images(palette))) {
    try {
      if (map.hasImage(id)) map.removeImage(id);
      map.addImage(id, data, { pixelRatio: RATIO });
    } catch (error) {
      console.warn(`Icon ${id} was not added`, error);
    }
  }
}

/** One badge as a canvas of `size` css pixels, for lists in the interface. */
export function drawIcon(kind, size = BADGE, palette = null) {
  const ratio = Math.max(2, Math.ceil((typeof devicePixelRatio === 'number' && devicePixelRatio) || 1));
  const canvas = drawBadge(kind, size * ratio, (size * ratio) / BADGE, palette, false);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const ring = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const path = (d) => `<path d="${d}"/>`;

const SIGNS = {
  search: ring(10.5, 10.5, 6.5) + path('M15.3 15.3L20 20'),
  close: path('M6 6L18 18M18 6L6 18'),
  layers: path('M12 3.5L20.5 8.25L12 13L3.5 8.25Z') + path('M3.5 12L12 16.75L20.5 12M3.5 15.75L12 20.5L20.5 15.75'),
  plus: path('M12 5V19M5 12H19'),
  minus: path('M5 12H19'),
  locate: ring(12, 12, 6.5) + dot(12, 12, 2.25) + path('M12 2.5V5.5M12 18.5V21.5M2.5 12H5.5M18.5 12H21.5'),
  drive: ring(12, 12, 8.75) + ring(12, 12, 2.25) + path('M9.75 12H3.25M14.25 12H20.75M12 14.25V20.75'),
  route: ring(6, 18.5, 2.5) + ring(18, 5.5, 2.5) + path('M8.5 18.5H16A3.25 3.25 0 0 0 16 12H8A3.25 3.25 0 0 1 8 5.5H15.5'),
  walk: dot(13, 4.5, 2) + path('M7.5 12.5L9 9.6L12.5 9L14.3 11.8L16.5 12.8M12.5 9L10.7 14.4L13.6 17L14.5 21.2M10.7 14.4L9.9 17.6L7.7 21.2'),
  bike: ring(6, 15, 3.5) + ring(18, 15, 3.5) + path('M6 15L9.5 8.5H15.5L12.5 15H6M9.5 8.5L12.5 15M18 15L14.7 5.5H17M8 5.5H10.5M9.5 8.5L9 5.5'),
  car: path('M5 11L6.6 6.3A2 2 0 0 1 8.5 5H15.5A2 2 0 0 1 17.4 6.3L19 11') + '<rect x="3.5" y="11" width="17" height="6" rx="2"/>' + path('M6.25 17V19M17.75 17V19') + dot(7.25, 14, 1.1) + dot(16.75, 14, 1.1),
  share: path('M12 15V3M7.5 7.5L12 3L16.5 7.5') + path('M8 10.5H6.5A2 2 0 0 0 4.5 12.5V19A2 2 0 0 0 6.5 21H17.5A2 2 0 0 0 19.5 19V12.5A2 2 0 0 0 17.5 10.5H16'),
  camera: path('M3 9A2 2 0 0 1 5 7H7.5L9 4.5H15L16.5 7H19A2 2 0 0 1 21 9V17.5A2 2 0 0 1 19 19.5H5A2 2 0 0 1 3 17.5Z') + ring(12, 13, 3.5),
  palette: path('M12 3.5A8.5 8.5 0 1 0 12 20.5C13.6 20.5 14.3 19.4 13.9 18.2C13.4 16.6 14.4 15.3 16 15.3H17.6C19.3 15.3 20.5 14 20.5 12.2C20.5 7.2 16.7 3.5 12 3.5Z') + dot(7.75, 12, 1.25) + dot(9.75, 8, 1.25) + dot(14.25, 8, 1.25),
  compass: ring(12, 12, 8.75) + path('M15.75 8.25L13.5 13.5L8.25 15.75L10.5 10.5Z'),
  radar: ring(12, 12, 8.75) + ring(12, 12, 4) + path('M12 12L18.2 5.8'),
  back: path('M15.5 5L8.5 12L15.5 19'),
  play: path('M7 5L18 12L7 19Z'),
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  menu: path('M4 7H20M4 12H20M4 17H20'),
  check: path('M5 12.25L10 17L19 7'),
  home: path('M3.5 11.5L12 4L20.5 11.5') + path('M6 9.5V18.5A1.5 1.5 0 0 0 7.5 20H16.5A1.5 1.5 0 0 0 18 18.5V9.5') + path('M10 20V14.5H14V20'),
};

/** An interface sign as svg text; it takes the colour of the text around it. */
export function svg(name) {
  const inside = Object.prototype.hasOwnProperty.call(SIGNS, name) ? SIGNS[name] : '';
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inside}</svg>`;
}
