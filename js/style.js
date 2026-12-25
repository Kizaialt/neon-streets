// Neon Streets, part 1: the look of the map. PALETTES + makeStyle(palette, settings) -> a MapLibre style.

export const PALETTES = {
  night: {
    id: 'night', name: 'Night', dark: true,
    bg: '#07060b', water: '#1d2a5c', green: '#213434', building: '#5e4682', buildingTop: '#a58ad2',
    motorway: '#ffa3cc', primary: '#ff8fc0', secondary: '#a65f92', minor: '#3a2f52', path: '#4d3f6b', casing: '#120d1c', rail: '#6d5f8c',
    route: '#a44cf2', label: '#f3ecff', halo: '#0a0811', accent: '#a44cf2', accent2: '#ff8fc0',
    text: '#ffffff', soft: '#a99fbd', card: 'rgba(18,14,28,0.82)',
  },
  sunset: {
    id: 'sunset', name: 'Sunset', dark: true,
    bg: '#170a1a', water: '#43205e', green: '#36263a', building: '#8a3a66', buildingTop: '#ff9d6b',
    motorway: '#ffb45e', primary: '#ff8a4c', secondary: '#c2497a', minor: '#51274b', path: '#6b3560', casing: '#200d22', rail: '#8d5a80',
    route: '#ff3d8b', label: '#fff0e6', halo: '#1b0b1e', accent: '#ff3d8b', accent2: '#ffa24d',
    text: '#fff6ef', soft: '#c9a3b5', card: 'rgba(38,16,40,0.82)',
  },
  ocean: {
    id: 'ocean', name: 'Ocean', dark: true,
    bg: '#050d18', water: '#0b3a5c', green: '#0f332f', building: '#1f5575', buildingTop: '#6fd0dc',
    motorway: '#7df3ff', primary: '#3fd6e0', secondary: '#23829b', minor: '#17354d', path: '#24506a', casing: '#071422', rail: '#43728a',
    route: '#19e3c2', label: '#e6fbff', halo: '#061019', accent: '#12bfae', accent2: '#6fe9ff',
    text: '#f1fdff', soft: '#8fb4c4', card: 'rgba(8,24,40,0.82)',
  },
  gold: {
    id: 'gold', name: 'Gold', dark: true,
    bg: '#080705', water: '#1c2126', green: '#23230f', building: '#594524', buildingTop: '#d9b463',
    motorway: '#ffdc85', primary: '#f0bd4f', secondary: '#94702f', minor: '#352b1a', path: '#4d3f25', casing: '#110e08', rail: '#75643f',
    route: '#ffc93d', label: '#fff4d9', halo: '#0b0906', accent: '#d99a1c', accent2: '#ffdc85',
    text: '#fffaf0', soft: '#b8a985', card: 'rgba(22,18,11,0.84)',
  },
  mono: {
    id: 'mono', name: 'Mono', dark: true,
    bg: '#0a0a0b', water: '#202226', green: '#17191a', building: '#4a4a4f', buildingTop: '#b9b9c0',
    motorway: '#ffffff', primary: '#dcdce0', secondary: '#85858c', minor: '#303034', path: '#46464b', casing: '#111113', rail: '#6a6a70',
    route: '#ffffff', label: '#f5f5f7', halo: '#0b0b0c', accent: '#76767e', accent2: '#ffffff',
    text: '#ffffff', soft: '#a1a1a8', card: 'rgba(22,22,24,0.84)',
  },
  day: {
    id: 'day', name: 'Day', dark: false,
    bg: '#f3e9db', water: '#a9d3e6', green: '#cfe0b6', building: '#f7f1e9', buildingTop: '#ffffff',
    motorway: '#ff6fa8', primary: '#ff8dbb', secondary: '#ffc2d9', minor: '#fffdf9', path: '#d8c3a9', casing: '#dcc7b2', rail: '#a89a8f',
    route: '#8a35e0', label: '#33263f', halo: '#fffaf2', accent: '#8a35e0', accent2: '#e8488a',
    text: '#251b30', soft: '#766a80', card: 'rgba(255,251,245,0.88)',
  },
};

const DEFAULTS = { buildings: true, height: 1, labels: true, icons: true, glow: 0.6, lang: 'local' };
const REGULAR = ['Noto Sans Regular'];
const BOLD = ['Noto Sans Bold'];

// ---- colours ----
function rgb(c) {
  const s = String(c || '').trim();
  let m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) return [...m[1]].map((x) => parseInt(x + x, 16));
  m = /^#([0-9a-f]{6})/i.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = /^rgba?\(([^)]+)\)/i.exec(s);
  if (m) return m[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3).map(Number);
  return [128, 128, 128];
}
function mix(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function fade(c, a) { return `rgba(${rgb(c).join(',')},${a})`; }

// ---- small expression helpers ----
const get = (k) => ['get', k];
const zoom = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
const isClass = (...list) => ['in', get('class'), ['literal', list]];
const isLine = ['in', ['geometry-type'], ['literal', ['LineString', 'MultiLineString']]];
const isArea = ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]];
const TUNNEL = ['==', get('brunnel'), 'tunnel'];
const BRIDGE = ['==', get('brunnel'), 'bridge'];
const GROUND = ['all', ['!', TUNNEL], ['!', BRIDGE]];
const rank = ['coalesce', get('rank'), 99];

// Roads from small to big: classes, first zoom, widths by zoom, colour key
const ROADS = [
  { id: 'service', classes: ['service', 'track', 'raceway', 'busway'], from: 14, w: [14, 0.6, 16, 3, 18, 9, 20, 24], c: 'minor' },
  { id: 'minor', classes: ['minor'], from: 12, w: [12, 0.5, 13, 1.1, 14, 2.4, 16, 7.5, 18, 21, 20, 58], c: 'minor' },
  { id: 'tertiary', classes: ['tertiary'], from: 10, w: [10, 0.5, 12, 1.3, 14, 3.6, 16, 10, 18, 26, 20, 68], c: 'tertiary' },
  { id: 'secondary', classes: ['secondary'], from: 8, w: [8, 0.5, 10, 1, 12, 2, 14, 5, 16, 12.5, 18, 30, 20, 76], c: 'secondary' },
  { id: 'primary', classes: ['primary'], from: 6, w: [6, 0.4, 8, 0.9, 10, 1.6, 12, 2.9, 14, 6.4, 16, 15, 18, 35, 20, 86], c: 'primary', glow: 0.85 },
  { id: 'trunk', classes: ['trunk'], from: 4, w: [4, 0.4, 6, 0.8, 8, 1.4, 10, 2.1, 12, 3.4, 14, 7, 16, 16, 18, 37, 20, 90], c: 'primary', glow: 1 },
  { id: 'motorway', classes: ['motorway'], from: 3, w: [3, 0.5, 5, 0.9, 7, 1.5, 9, 2.2, 11, 3.2, 13, 5.4, 14, 7.6, 16, 17, 18, 39, 20, 94], c: 'motorway', glow: 1 },
];

// Width by zoom; slip roads are narrower. change(w) turns the road's width into that of its casing or glow.
function width(stops, change = (w) => w) {
  const out = ['interpolate', ['exponential', 1.4], ['zoom']];
  for (let i = 0; i < stops.length; i += 2) {
    const w = stops[i + 1];
    out.push(stops[i], ['case', ['==', get('ramp'), 1], +change(w * 0.6).toFixed(2), +change(w).toFixed(2)]);
  }
  return out;
}
const casingWidth = (w) => w + Math.min(8, Math.max(1, w * 0.28));
const glowWidth = (w) => Math.min(120, 5 + w * 2.6);
const glowBlur = (w) => Math.min(70, 3.5 + w * 1.5);

// ---- which icon a place gets (the KINDS of the contract) ----
const KIND_OF = {
  hospital: ['hospital', 'clinic', 'doctors', 'dentist'],
  police: ['police', 'fire_station'],
  fuel: ['fuel', 'charging_station'],
  bus: ['bus', 'bus_stop', 'bus_station', 'railway', 'station', 'halt', 'tram_stop', 'subway', 'subway_entrance', 'ferry_terminal'],
  pharmacy: ['pharmacy', 'chemist'],
  shop: ['shop', 'grocery', 'supermarket', 'convenience', 'mall', 'department_store', 'clothing_store', 'clothes', 'alcohol_shop', 'marketplace',
    'bakery', 'butcher', 'electronics', 'mobile_phone', 'hairdresser', 'beauty', 'furniture', 'books', 'shoes', 'jewelry', 'florist', 'laundry', 'car'],
  bank: ['bank', 'atm', 'bureau_de_change'],
  cafe: ['cafe', 'ice_cream', 'tea'],
  restaurant: ['restaurant', 'fast_food', 'food_court'],
  bar: ['bar', 'pub', 'beer', 'nightclub', 'biergarten'],
  park: ['park', 'garden', 'playground', 'zoo', 'campsite', 'camp_site', 'golf', 'picnic_site', 'viewpoint'],
  hotel: ['lodging', 'hotel', 'motel', 'hostel', 'guest_house', 'apartment', 'chalet'],
  school: ['school', 'college', 'university', 'kindergarten', 'library'],
  airport: ['airport', 'aerodrome', 'airfield', 'terminal', 'heliport'],
  museum: ['museum', 'art_gallery', 'gallery', 'attraction', 'castle', 'monument', 'artwork', 'memorial', 'ruins', 'archaeological_site'],
  cinema: ['cinema', 'theatre', 'music', 'arts_centre', 'theme_park'],
  gym: ['gym', 'fitness_centre', 'sports_centre', 'stadium', 'swimming', 'swimming_pool', 'pitch', 'sports'],
  worship: ['place_of_worship', 'monastery', 'church', 'mosque', 'temple', 'synagogue'],
};
function kindMatch(key, otherwise) {
  const out = ['match', ['coalesce', get(key), '']];
  for (const [kind, names] of Object.entries(KIND_OF)) out.push(names, 'poi-' + kind);
  out.push(otherwise);
  return out;
}
const POI_ICON = kindMatch('subclass', kindMatch('class', 'poi-other'));
const POI_NOISE = ['entrance', 'bicycle_parking', 'motorcycle_parking', 'parking', 'information', 'recycling', 'waste_basket', 'waste_disposal', 'bollard', 'gate',
  'lift_gate', 'cycle_barrier', 'toilets', 'drinking_water', 'post_box', 'telephone', 'bench', 'shelter', 'vending_machine', 'swing_gate', 'stile', 'toll_booth', 'cemetery', 'pitch'];

// ---- the style ----
export function makeStyle(palette, settings) {
  const p = { ...PALETTES.night, ...(palette || {}) };
  const s = { ...DEFAULTS, ...(settings || {}) };
  const dark = p.dark !== false;
  const glow = Math.max(0, Math.min(1, Number(s.glow) || 0)) * (dark ? 1 : 0.55);
  const tall = Math.max(0, Number.isFinite(Number(s.height)) ? Number(s.height) : 1);
  // In Mongolia a name carries the old script behind the new one: it is cut where the first old letter comes
  const whole = ['to-string', ['coalesce', get('name'), get('name_en')]];
  const ends = Array.from({ length: 35 }, (_, i) => ['index-of', ' ' + String.fromCharCode(0x1820 + i), whole]);
  const oneScript = ['let', 'end', ['min', ...ends.map((e) => ['case', ['<', e, 0], 9999, e])], ['slice', whole, 0, ['var', 'end']]];
  const name = s.lang === 'en'
    ? ['coalesce', get('name:en'), get('name_en'), get('name:latin'), get('name')]
    : ['case', ['has', 'name:nonlatin'], oneScript, ['coalesce', get('name'), get('name_en')]];

  const colour = {
    ...p,
    tertiary: mix(p.minor, p.secondary, 0.45),
    shore: mix(p.water, dark ? '#ffffff' : p.accent2, dark ? 0.24 : 0.02),
    river: mix(p.water, dark ? '#ffffff' : '#4a90b0', 0.1),
    town: mix(p.bg, p.building, dark ? 0.13 : 0.35),
    works: mix(p.bg, p.minor, dark ? 0.3 : 0.45),
    wood: mix(p.bg, p.green, 0.7),
    waterText: dark ? mix(p.water, '#ffffff', 0.62) : mix(p.water, '#123a5c', 0.72),
    quiet: mix(p.label, p.bg, dark ? 0.26 : 0.18),
  };
  const layers = [];
  const add = (id, type, from, paint, extra = {}) => {
    const layer = { id, type, source: 'world', 'source-layer': from, ...extra, paint };
    layers.push(layer);
  };

  // Ground
  layers.push({ id: 'background', type: 'background', paint: { 'background-color': p.bg } });
  add('land-town', 'fill', 'landuse', { 'fill-color': colour.town, 'fill-opacity': zoom(6, 0.9, 12, 0.7, 16, 0.4) },
    { filter: isClass('residential', 'suburb', 'neighbourhood', 'quarter', 'commercial', 'retail') });
  add('land-works', 'fill', 'landuse', { 'fill-color': colour.works, 'fill-opacity': 0.55 },
    { minzoom: 10, filter: isClass('industrial', 'railway', 'military', 'garages', 'school', 'university', 'college', 'hospital', 'stadium') });
  add('land-wood', 'fill', 'landcover', { 'fill-color': colour.wood, 'fill-opacity': zoom(2, 0.55, 8, 0.7, 14, 0.85) },
    { filter: isClass('wood', 'wetland') });
  add('land-grass', 'fill', 'landcover', { 'fill-color': colour.green, 'fill-opacity': zoom(6, 0.35, 12, 0.6, 15, 0.8) },
    { filter: isClass('grass') });
  add('land-sand', 'fill', 'landcover', { 'fill-color': mix(p.bg, dark ? '#c9a36a' : '#ecd29b', dark ? 0.16 : 0.6), 'fill-opacity': 0.7 },
    { filter: isClass('sand') });
  add('land-ice', 'fill', 'landcover', { 'fill-color': mix(p.bg, '#ffffff', dark ? 0.13 : 0.7), 'fill-opacity': 0.8 },
    { filter: isClass('ice') });
  add('park', 'fill', 'park', { 'fill-color': p.green, 'fill-opacity': zoom(4, 0.3, 10, 0.5, 14, 0.85) });
  add('land-green', 'fill', 'landuse', { 'fill-color': p.green, 'fill-opacity': 0.8 },
    { minzoom: 10, filter: isClass('cemetery', 'pitch', 'playground', 'zoo', 'park') });
  add('pitch-edge', 'line', 'landuse', { 'line-color': mix(p.green, p.label, 0.25), 'line-width': zoom(15, 0.5, 18, 2) },
    { minzoom: 15, filter: isClass('pitch') });

  // Water
  add('waterway', 'line', 'waterway', {
    'line-color': colour.river,
    'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 8, ['match', get('class'), 'river', 0.6, 0.2], 13, ['match', get('class'), 'river', 2, 0.8], 18, ['match', get('class'), 'river', 14, 5]],
  }, { minzoom: 7, filter: ['!', TUNNEL], layout: { 'line-cap': 'round', 'line-join': 'round' } });
  add('water', 'fill', 'water', { 'fill-color': p.water }, { filter: ['!', TUNNEL] });
  add('water-shore-glow', 'line', 'water', { 'line-color': colour.shore, 'line-width': zoom(3, 1.5, 10, 5, 16, 9), 'line-blur': zoom(3, 1.5, 10, 4, 16, 7), 'line-opacity': 0.45 },
    { minzoom: 2, filter: ['!', TUNNEL], layout: { 'line-join': 'round' } });
  add('water-shore', 'line', 'water', { 'line-color': colour.shore, 'line-width': zoom(0, 0.5, 6, 0.8, 12, 1.2, 18, 2.4), 'line-opacity': 0.9 },
    { filter: ['!', TUNNEL], layout: { 'line-join': 'round' } });

  // Runways and piers
  add('runway-area', 'fill', 'aeroway', { 'fill-color': colour.works, 'fill-opacity': 0.8 }, { minzoom: 11, filter: isArea });
  add('taxiway', 'line', 'aeroway', { 'line-color': mix(p.minor, p.rail, 0.3), 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 0.8, 16, 8, 19, 40] },
    { minzoom: 12, filter: ['all', isLine, isClass('taxiway')], layout: { 'line-join': 'round' } });
  add('runway', 'line', 'aeroway', { 'line-color': mix(p.minor, p.rail, 0.65), 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 10, 1, 13, 5, 16, 26, 19, 130] },
    { minzoom: 10, filter: ['all', isLine, isClass('runway')] });
  add('runway-line', 'line', 'aeroway', { 'line-color': p.label, 'line-opacity': 0.6, 'line-width': zoom(13, 0.6, 18, 2.5), 'line-dasharray': [8, 8] },
    { minzoom: 13, filter: ['all', isLine, isClass('runway')] });
  add('pier-area', 'fill', 'transportation', { 'fill-color': colour.works }, { minzoom: 12, filter: ['all', isArea, isClass('pier', 'bridge')] });
  add('pier', 'line', 'transportation', { 'line-color': mix(p.minor, p.path, 0.5), 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 13, 0.8, 17, 6, 20, 26] },
    { minzoom: 13, filter: ['all', isLine, isClass('pier')], layout: { 'line-cap': 'round' } });
  add('ferry', 'line', 'transportation', { 'line-color': colour.shore, 'line-width': zoom(8, 0.6, 16, 1.8), 'line-dasharray': [3, 3], 'line-opacity': 0.7 },
    { minzoom: 8, filter: ['all', isLine, isClass('ferry')] });

  // Flat buildings: before the 3D ones grow, or alone when 3D is off
  const flat = { minzoom: 13 };
  if (s.buildings) flat.maxzoom = 14.6;
  add('buildings-flat', 'fill', 'building', {
    'fill-color': mix(p.bg, p.building, dark ? 0.6 : 0.95),
    'fill-outline-color': dark ? mix(p.bg, p.building, 0.95) : p.casing,
    'fill-opacity': s.buildings ? zoom(13, 0, 13.4, 0.75, 14.2, 0.75, 14.6, 0) : zoom(13, 0, 13.5, 0.9),
  }, flat);

  // Big cities glow from far away, before their roads can be seen
  if (glow > 0) {
    add('city-glow', 'circle', 'place', {
      'circle-color': p.primary, 'circle-blur': 1.1, 'circle-pitch-alignment': 'map',
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, ['interpolate', ['linear'], rank, 1, 9, 8, 3], 7, ['interpolate', ['linear'], rank, 1, 38, 8, 12]],
      'circle-opacity': zoom(2, +(0.75 * glow).toFixed(3), 5, +(0.6 * glow).toFixed(3), 8, 0),
    }, { minzoom: 1, maxzoom: 8, filter: isClass('city') });
  }

  // Roads
  const round = { 'line-cap': 'round', 'line-join': 'round' };
  const butt = { 'line-cap': 'butt', 'line-join': 'round' };
  const roadFilter = (road, where) => ['all', isLine, isClass(...road.classes), where];
  for (const road of ROADS.filter((r) => r.from <= 12)) {
    const c = mix(colour[road.c], p.bg, 0.58);
    add(`tunnel-${road.id}`, 'line', 'transportation', { 'line-color': c, 'line-width': width(road.w, (w) => w * 0.85), 'line-dasharray': [1.6, 0.9], 'line-opacity': 0.75 },
      { minzoom: Math.max(road.from, 5), filter: roadFilter(road, TUNNEL), layout: butt });
  }
  if (glow > 0) {
    for (const road of ROADS.filter((r) => r.glow)) {
      const top = glow * road.glow;
      add(`road-glow-${road.id}`, 'line', 'transportation', {
        'line-color': mix(colour[road.c], p.accent2, 0.35), 'line-width': width(road.w, glowWidth), 'line-blur': width(road.w, glowBlur),
        'line-opacity': zoom(4, +(top * 0.4).toFixed(3), 9, +(top * 0.5).toFixed(3), 14, +(top * 0.6).toFixed(3), 18, +(top * 0.42).toFixed(3)),
      }, { minzoom: road.from, filter: roadFilter(road, ['!', TUNNEL]), layout: round });
    }
  }
  add('path', 'line', 'transportation', { 'line-color': p.path, 'line-width': zoom(14, 0.6, 17, 1.8, 20, 5), 'line-dasharray': [2, 1.4], 'line-opacity': 0.85 },
    { minzoom: 14, filter: ['all', isLine, isClass('path'), ['!', TUNNEL]], layout: { 'line-join': 'round' } });

  const roads = (prefix, where, layout, edge) => {
    for (const road of ROADS) {
      add(`${prefix}-casing-${road.id}`, 'line', 'transportation', { 'line-color': edge, 'line-width': width(road.w, casingWidth), 'line-opacity': zoom(road.from, 0, road.from + 1.5, 1) },
        { minzoom: Math.max(road.from, 7), filter: roadFilter(road, where), layout });
    }
    for (const road of ROADS) {
      add(`${prefix}-${road.id}`, 'line', 'transportation', { 'line-color': colour[road.c], 'line-width': width(road.w), 'line-opacity': zoom(road.from, 0.35, road.from + 1.5, 1) },
        { minzoom: road.from, filter: roadFilter(road, where), layout: round });
    }
  };
  const rails = (prefix, where) => {
    add(`${prefix}-line`, 'line', 'transportation', { 'line-color': mix(p.rail, p.bg, 0.45), 'line-width': zoom(10, 0.5, 14, 1, 18, 2.6) },
      { minzoom: 10, filter: ['all', isLine, isClass('rail', 'transit'), where] });
    add(`${prefix}-ties`, 'line', 'transportation', { 'line-color': p.rail, 'line-width': zoom(13, 1.6, 16, 3, 19, 7), 'line-dasharray': [0.5, 2.6] },
      { minzoom: 13, filter: ['all', isLine, isClass('rail', 'transit'), where] });
  };
  roads('road', GROUND, round, p.casing);
  rails('rail', GROUND);
  roads('bridge', BRIDGE, butt, dark ? mix(p.casing, p.label, 0.13) : mix(p.casing, p.label, 0.22));
  rails('rail-bridge', BRIDGE);

  // Borders
  const land = ['!=', ['coalesce', get('maritime'), 0], 1];
  const level = ['coalesce', get('admin_level'), 99];
  add('border-state', 'line', 'boundary', { 'line-color': mix(p.accent, p.bg, 0.35), 'line-width': zoom(3, 0.5, 8, 1.2, 14, 2), 'line-dasharray': [3, 2], 'line-opacity': zoom(3, 0.35, 6, 0.6) },
    { minzoom: 3, filter: ['all', land, ['>=', level, 3], ['<=', level, 4]] });
  if (glow > 0) {
    add('border-country-glow', 'line', 'boundary', { 'line-color': p.accent, 'line-width': zoom(1, 3, 6, 8, 12, 14), 'line-blur': zoom(1, 3, 6, 7, 12, 12), 'line-opacity': +(glow * 0.45).toFixed(3) },
      { filter: ['all', land, ['==', level, 2]], layout: round });
  }
  add('border-country', 'line', 'boundary', { 'line-color': mix(p.accent, p.label, dark ? 0.25 : 0.1), 'line-width': zoom(0, 0.5, 4, 1, 8, 1.8, 14, 3), 'line-opacity': 0.8 },
    { filter: ['all', land, ['==', level, 2]], layout: round });

  // 3D buildings
  if (s.buildings) {
    const h = ['coalesce', get('render_height'), 6];
    add('buildings-3d', 'fill-extrusion', 'building', {
      'fill-extrusion-color': ['interpolate', ['linear'], h, 0, p.building, 25, mix(p.building, p.buildingTop, 0.18), 70, mix(p.building, p.buildingTop, 0.55), 180, p.buildingTop],
      'fill-extrusion-height': zoom(14, 0, 15, ['*', h, tall]),
      'fill-extrusion-base': zoom(14, 0, 15, ['*', ['coalesce', get('render_min_height'), 0], tall]),
      'fill-extrusion-opacity': zoom(14, 0, 14.4, 0.92),
      'fill-extrusion-vertical-gradient': true,
    }, { minzoom: 14, filter: ['!=', ['coalesce', get('hide_3d'), false], true] });
  }

  // Labels: the last layers win the room, so big things come last
  const ink = (color, w = 1.6) => ({ 'text-color': color, 'text-halo-color': fade(p.halo, 0.92), 'text-halo-width': w, 'text-halo-blur': 0.4 });
  if (s.labels) {
    const along = (size, font, space) => ({
      'symbol-placement': 'line', 'symbol-spacing': space, 'text-field': name, 'text-font': font, 'text-size': size,
      'text-rotation-alignment': 'map', 'text-pitch-alignment': 'viewport', 'text-keep-upright': true, 'text-max-angle': 32, 'text-padding': 6, 'text-letter-spacing': 0.02,
    });
    add('house-number', 'symbol', 'housenumber', ink(colour.quiet, 1.2),
      { minzoom: 17.5, layout: { 'text-field': ['to-string', get('housenumber')], 'text-font': REGULAR, 'text-size': 10.5, 'text-padding': 6 } });
    add('water-name-line', 'symbol', 'waterway', ink(colour.waterText, 1.2),
      { minzoom: 12, filter: isClass('river', 'canal'), layout: { ...along(zoom(12, 11, 17, 14), REGULAR, 500), 'text-letter-spacing': 0.12 } });
    add('street-name-minor', 'symbol', 'transportation_name', ink(colour.quiet),
      { minzoom: 15, filter: isClass('minor', 'service', 'track', 'path'), layout: along(zoom(15, 10.5, 18, 14), REGULAR, 320) });
    add('street-name-medium', 'symbol', 'transportation_name', ink(p.label),
      { minzoom: 14, filter: isClass('tertiary', 'secondary'), layout: along(zoom(14, 11, 18, 15.5), BOLD, 360) });
    add('street-name-major', 'symbol', 'transportation_name', ink(p.label, 1.9),
      { minzoom: 13, filter: isClass('primary', 'trunk', 'motorway'), layout: along(zoom(13, 11.5, 16, 14, 19, 18), BOLD, 400) });
  }

  // Icons
  if (s.icons) {
    const real = ['all', ['has', 'name'], ['!', ['in', ['coalesce', get('class'), ''], ['literal', POI_NOISE]]], ['!', ['in', ['coalesce', get('subclass'), ''], ['literal', POI_NOISE]]]];
    const upTo = (n) => ['all', ...real.slice(1), ['<=', rank, n]];
    const layout = {
      'icon-image': POI_ICON, 'icon-size': zoom(14.5, 0.72, 16, 0.88, 18, 1), 'icon-padding': 10, 'icon-allow-overlap': false, 'symbol-sort-key': rank,
      'icon-pitch-alignment': 'viewport', 'icon-rotation-alignment': 'viewport',
    };
    if (s.labels) {
      Object.assign(layout, {
        'text-field': ['step', ['zoom'], '', 16, name], 'text-font': BOLD, 'text-size': zoom(16, 11, 19, 13), 'text-anchor': 'top', 'text-offset': [0, 1.35],
        'text-max-width': 8, 'text-padding': 4, 'text-optional': true,
      });
    }
    add('places', 'symbol', 'poi', { ...(s.labels ? ink(p.label, 1.5) : {}), 'icon-opacity': zoom(14.5, 0, 14.9, 1) },
      { minzoom: 14.5, filter: ['step', ['zoom'], upTo(12), 15, upTo(25), 16, upTo(60), 17, real], layout });
  }

  if (s.labels) {
    const spot = (size, font, more = {}) => ({ 'text-field': name, 'text-font': font, 'text-size': size, 'text-max-width': 8, 'text-padding': 8, 'symbol-sort-key': rank, ...more });
    add('water-name', 'symbol', 'water_name', ink(colour.waterText, 1.2),
      { filter: ['!', isLine], layout: spot(['interpolate', ['linear'], ['zoom'], 1, ['match', get('class'), 'ocean', 13, 9], 6, ['match', get('class'), 'ocean', 20, 13], 14, 15], REGULAR, { 'text-letter-spacing': 0.18, 'text-max-width': 6 }) });
    add('place-district', 'symbol', 'place', { ...ink(colour.quiet), 'text-opacity': zoom(16, 1, 17, 0) },
      { minzoom: 13, maxzoom: 17, filter: isClass('neighbourhood', 'quarter', 'hamlet', 'isolated_dwelling'), layout: spot(zoom(13, 11, 16, 14), BOLD, { 'text-letter-spacing': 0.06 }) });
    add('place-suburb', 'symbol', 'place', { ...ink(dark ? mix(p.accent2, p.label, 0.45) : mix(p.accent, p.label, 0.4)), 'text-opacity': zoom(15.5, 1, 16.5, 0) },
      { minzoom: 11, maxzoom: 16.5, filter: isClass('suburb', 'borough'), layout: spot(zoom(11, 11, 15, 16), BOLD, { 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 }) });
    add('place-village', 'symbol', 'place', ink(colour.quiet),
      { minzoom: 10, maxzoom: 16, filter: isClass('village'), layout: spot(zoom(10, 10.5, 15, 16), BOLD) });
    add('place-town', 'symbol', 'place', ink(p.label),
      { minzoom: 7, maxzoom: 15.5, filter: isClass('town'), layout: spot(zoom(7, 11, 14, 20), BOLD) });
    add('place-state', 'symbol', 'place', { ...ink(colour.quiet, 1.3), 'text-opacity': 0.75 },
      { minzoom: 4.5, maxzoom: 8, filter: isClass('state', 'province'), layout: spot(zoom(4.5, 9.5, 8, 14), BOLD, { 'text-transform': 'uppercase', 'text-letter-spacing': 0.14 }) });
    add('place-city', 'symbol', 'place', ink(p.label, 2),
      { minzoom: 3, maxzoom: 14.5, filter: isClass('city'), layout: spot(['interpolate', ['linear'], ['zoom'],
        3, ['interpolate', ['linear'], rank, 1, 13, 8, 10], 8, ['interpolate', ['linear'], rank, 1, 22, 8, 15], 13, ['interpolate', ['linear'], rank, 1, 32, 8, 24]], BOLD) });
    add('place-country', 'symbol', 'place', ink(dark ? mix(p.accent2, p.label, 0.6) : p.label, 2),
      { minzoom: 1, maxzoom: 7, filter: isClass('country'), layout: spot(['interpolate', ['linear'], ['zoom'],
        1, ['interpolate', ['linear'], rank, 1, 11, 6, 8], 6, ['interpolate', ['linear'], rank, 1, 24, 6, 15]], BOLD, { 'text-transform': 'uppercase', 'text-letter-spacing': 0.1, 'text-max-width': 6 }) });
  }

  return {
    version: 8,
    name: `Neon Streets ${p.name}`,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { world: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    transition: { duration: 300, delay: 0 },
    light: dark
      ? { anchor: 'viewport', color: mix(p.accent2, '#ffffff', 0.72), intensity: 0.42, position: [1.4, 215, 38] }
      : { anchor: 'viewport', color: '#fff6ea', intensity: 0.28, position: [1.3, 205, 32] },
    sky: {
      'sky-color': dark ? mix(p.bg, p.accent, 0.12) : '#9fd0ea',
      'horizon-color': dark ? mix(p.bg, mix(p.accent, p.accent2, 0.4), 0.55) : '#ffd9e4',
      'fog-color': dark ? mix(p.bg, p.accent, 0.2) : mix(p.bg, '#ffd9e4', 0.4),
      'sky-horizon-blend': 0.75, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75,
      'atmosphere-blend': zoom(0, dark ? 0.7 : 0.9, 5, 0.5, 8, 0),
    },
    layers,
  };
}
