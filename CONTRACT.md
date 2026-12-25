# Neon Streets: how the parts fit together
A static website (no build step, plain ES modules, served as files from GitHub Pages under a sub folder: only relative paths). The whole world as a night-time
game map: near-black ground, purple 3D buildings, glowing pink avenues, round icons, a purple route, a radar. Original artwork only: no Rockstar or GTA
names, logos, fonts or pictures anywhere. Looks: bold, minimal, Apple-like, exactly centred, works with a finger on a phone (360 px wide) and with a mouse.
Font: `Inter, system-ui, sans-serif`. MapLibre GL JS 5 is loaded from a CDN as the global `maplibregl`. No other libraries.

Data: vector tiles `https://tiles.openfreemap.org/planet` (OpenMapTiles schema: layers water, waterway, landcover, landuse, park, building (render_height,
render_min_height), transportation (class, brunnel), transportation_name, poi (class, subclass, rank), place (class, rank), aeroway, boundary...), fonts
`https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf` ("Noto Sans Regular", "Noto Sans Bold"). The credit must stay visible (main.js does that).

## app (made by main.js, given to every part)
- `app.map` main map; `app.palette` current palette object; `app.settings` = { buildings: true, height: 1, labels: true, icons: true, glow: 0.6, lang: 'local' }
- `app.setPalette(idOrObject)`, `app.setSettings(patch)`: rebuild the style; `app.toast(text)`; `app.on(name, fn)`, `app.emit(name, data)`
- events: `style` (the style was (re)loaded: add your own images, sources and layers again now, every time), `palette`, `settings`,
  `place` {name, sub, lngLat} (a place was chosen or null), `route` {points:[[lng,lat]..], steps, metres, seconds} or null,
  `me` {lngLat, heading, speed, pretend} (position while following or driving), `clean` true/false (hide all controls, for pictures)
- css variables on :root kept up to date by main.js: --bg, --card (translucent dark), --text, --soft, --accent, --accent2, --line

## Slots in index.html (fixed layers over the map; each part fills only its own)
`#map` | `#search` top centre, max 440 px wide | `#side` right edge, a column of round 48 px buttons (append yours, class `round`) | `#hud` bottom left |
`#sheet` bottom centre, cards for place and route | `#studio` right panel / bottom sheet on phones, closed at first | `#toast`
Shared classes in css/base.css (main): `.card` (dark, blurred, radius 22), `.round` (48 px round button), `.primary` (accent button), `.on`. body.clean hides all slots.

## Parts
1. `js/style.js`: `export const PALETTES` (object by id; first is `night`; also `sunset`, `ocean`, `gold`, `mono`, `day`), `export function makeStyle(palette, settings)`
   -> MapLibre style. Palette keys: id, name, dark, bg, water, green, building, buildingTop, motorway, primary, secondary, minor, path, casing, rail, route, label, halo,
   accent, accent2, text, soft, card. Layers for icons use `icon-image: 'poi-<kind>'`.
2. `js/icons.js`: `export function addIcons(map, palette)` (all images `poi-<kind>`, `me` arrow, `flag`, drawn on canvas at pixelRatio 2), `export const KINDS`
   = hospital police fuel bus pharmacy shop bank cafe restaurant bar park hotel school airport museum cinema gym worship other; `export function svg(name)`: inline
   svg text of the interface signs: search close layers plus minus locate drive route walk bike car share camera palette compass radar back play stop menu check.
3. `js/hud.js` + `css/hud.css`: `export function startHud(app)`
4. `js/travel.js` + `css/travel.css`: `export function startTravel(app)`
5. `js/studio.js` + `css/studio.css`: `export function startStudio(app)`
