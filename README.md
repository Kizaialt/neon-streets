# Neon Streets
Every city in the world as a neon game map: 3D buildings, round icons, a radar, search, routes, driving, your own colours, wallpapers.
A static website without a build step. Open it through any web server: `python -m http.server` in this folder.

- `js/style.js` the map style and its palettes, `js/icons.js` the icons, `js/hud.js` radar and street card, `js/travel.js` search and routes,
  `js/studio.js` colours, links and pictures, `js/homes.js` and `js/homes-cards.js` the housing prices, `js/main.js` holds them together. How they fit: `CONTRACT.md`.
- Map: [MapLibre GL JS](https://maplibre.org) (BSD-3-Clause). Data: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), tiles by
  [OpenFreeMap](https://openfreemap.org), search by [Photon](https://photon.komoot.io), routes by [Valhalla on FOSSGIS](https://valhalla.openstreetmap.de).
  The credit on the map has to stay.
- What you search for and the start and end of a route go to those services. Your position is only used when you press the button for it.
- Housing prices of Ulaanbaatar (`data/ub`): asking prices from ads on unegui.mn, June to December 2026, live and archived, collected by the author. Only totals
  and anonymous numbers, no advertiser, no text, no exact place of an ad. Borders of khoroos, land parcels and building numbers: the public map of egazar.gov.mn. They are asking prices, not sale prices.
- An own design, not connected with any game or its makers.

MIT licence for the code of this project.
