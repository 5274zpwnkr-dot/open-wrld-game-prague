# Prague Drive: handover for coding agents

Free-driving 3D car game set in golden-hour Prague, for iPhone Safari in landscape. The player picks one of three cars and drives.

Live: https://5274zpwnkr-dot.github.io/open-wrld-game-prague/ (GitHub Pages, folder `/`). Work from `main` and open pull requests into `main`.

## Working with the owner

- The owner does not code and works from an iPhone. Write updates in plain language, and give GitHub tasks as short numbered steps.
- Say how long work will take, make sensible decisions yourself, and say which ones you made. Ask only when the answer changes the game a lot.
- Never say something works unless you ran it and looked at it. Say clearly what you could not test.
- Make one improvement at a time, so it can be tried on the phone and undone.

## Priorities, in order

1. Prague is beautiful and instantly recognisable.
2. It runs smoothly on an iPhone 15 (goal: 60 fps).
3. The three cars feel good and clearly different.

Work on one phase per task. Open a separate PR into main, keep the game playable and stop for the owner to test on an iPhone. The requested order is driving, real centre map, buildings and streets, Prague 6, trams, weather and settings, then cars and traffic. Trams and weather are approved for their respective phases.

Still out of scope unless requested: races, timers, AI opponents, police, pedestrians, day/night, visible crash damage, multiplayer.

## Hard rules

- Plain ES modules, no build step, no framework. The files in the repository are the website.
- Three.js is pinned to 0.187.0 through the import map in `index.html`. The version is also in the `modulepreload` link there and in `tools/shot.mjs`.
- Make all models, textures and sounds in code. For map work, use compressed OpenStreetMap data in the repository and appropriately licensed elevation data. Credit “© OpenStreetMap contributors” in settings and credit the elevation source. Never call map services in play. Use openly licensed reference photos, never Google Maps or Street View. If access fails, report what needs enabling. Never pass an invented layout off as real.
- Relative paths with exact upper/lower case. Keep `.nojekyll`.
- `physics.js`, `traffic.js` and `roads.js` must not use Three.js or the page, because the tests run them in Node.
- Avoid creating objects every frame. Free graphics memory when switching cars.
- Limits in the heaviest view: 100 draw calls for the main picture, 150 including shadows and reflections, about 350,000 triangles, about 100 MB of textures, no texture side over 2048 px. If over, simplify distant details first and reduce reflections, shadow size or traffic as needed. Preserve the landmarks.
- Phone screen: nothing under the notch, buttons at least 56 px, no overlaps at 852x393, 852x340 and 667x375, three touches at once.

## Conventions

- Metres. x = east, z = south, y = up. Heading 0 = north, clockwise, in radians. Car forward = (sin h, -cos h). Models face -z, and Three `rotation.y = -h`.
- Physics runs in fixed steps (`STEP`) and is interpolated for drawing.
- Static scenery goes through `Builder` (`geo.js`) into map tiles that share one material. Do not add separate meshes for scenery.
- Material tints are squared in the shader, so colours in code look darker on screen.
- Layers (`layers.js`) name the surfaces; `paint.js` paints them.

## Files in `src/`

| Area | Files |
|---|---|
| Start, main loop, automatic quality | `main.js` |
| Streets, river, terrain (the single source for map, physics and traffic) | `roads.js` |
| Compressed map and terrain queries | `mapdata.js`, `terrain.js`, `../data/` |
| Real-scale ground, streets and building streaming | `centre.js`, `stream.js`, `frontage.js` |
| City building | `world.js`, `blocks.js`, `lots.js`, `buildings.js`, `landmarks.js`, `monuments.js`, `bridges.js`, `roadmesh.js`, `props.js`, `kit.js` |
| Geometry, surfaces, light | `geo.js`, `layers.js`, `paint.js`, `textures.js`, `shaders.js` |
| Player cars | `physics.js` (handling, `SPECS`), `cars.js` (shape), `carpaint.js` (painted details) |
| Traffic | `traffic.js` (behaviour), `trafficview.js` (drawing) |
| Controls, screen, sound | `controls.js`, `ui.js`, `hud.js`, `garage.js`, `audio.js`, `views.js` |

Two automatic helpers in `main.js`: `adapt()` lowers or raises sharpness from the frame rate, and `budget()` shortens the detail distance (`world.farScale`) when a view is too heavy.

## Centre map

The default game uses a 4,224 × 3,168 m crop of July 2019 OpenStreetMap and a NASA SRTM tile. Read [the source and licence notes](data/README.md) before changing map data. The conversion tools are `tools/import_map.py`, `tools/streets.py` and `tools/terrain.py`. Run `tools/streetscape.py` against the same OSM file after rebuilding the blocks. Street details reference the exact vertex order in the compressed rings. Use `tools/compare_map.py` to draw the runtime roads beside the original OSM ways. Do not fetch a map or terrain service from the game.

Keep collision geometry and the skyline resident. Fetch precise blocks from local `data/blocks/` only. Keep the coarse mesh until a complete detailed mesh is ready. Landmarks have their own permanent batches. District palette indices and addresses come from `data/streetscape.bin`. The detail stream builds 66 m batches for street-facing ornaments. Compute their bounds with `Builder.streamGeometry()`, which yields regularly during large builds. Keep the existing wall visible as the trim arrives. Settings is in the garage. `?circuit=1` selects the original fictional fast ring, separate from the centre. Set `PRAGUE_CIRCUIT=1` for Node circuit tests. The ring test selects it automatically.

## Run and check

Serve the folder with any static web server, for example `python3 -m http.server`. Node 22 runs the tests; nothing needs installing for these:

```sh
sh tools/check.sh                 # syntax; prints nothing when all is well
node tools/test-physics.mjs       # 0-100 and top speed of each car
node tools/test-network.mjs       # a robot drives every road, then 200 crashes
node tools/test-ring.mjs          # flat-out laps of the ring road
node tools/test-traffic.mjs 10    # ten minutes per scenario, including the circuit
node tools/test-map.mjs           # compressed files, connectivity, grades and starts
```

`test-network` prints a report instead of pass/fail: `stuck` must be empty and `outside`, `nan`, `jitter` and `jump` must be 0.

Also run `THREE_DIR=/path/to/node_modules/three node tools/test-city.mjs` with Node 22.15+ and Three.js 0.187.0 to drive the city with all static obstacles enabled. Also run `THREE_DIR=/path/to/node_modules/three node tools/test-streetscape.mjs` to validate all wall and plate references, landmark frames, streamed geometry, bounds and eviction. Neither requires a browser.

Screenshots need Playwright with Chromium, and a local copy of the `three` 0.187.0 npm package. `tools/shot.mjs` looks up Playwright from the global install, and its built-in path for Three.js does not exist on other machines, so always set `THREE_DIR`:

```sh
THREE_DIR=/path/to/node_modules/three node tools/shot.mjs OUTDIR bridge=view=bridge castle=view=castle
```

Address options: `?view=NAME` (bridge, castle, square, dancing, theatre, wenceslas, malastrana, embankment, river, clock, powder, hradcany, josefov, charles, rudolfinum, nerudova, celetna, parizska, vitus, orloj, houses, towers, golden, synagogue, loggia, museum, ring, tunnel, garage), `?at=x,z,headingDegrees` (skip the garage), `?cam=x,y,z,tx,ty,tz,fov`, `?debug=1` (frame rate, draw calls, triangles), `?quiet` (no traffic), `?still=1` (fixed sharpness), `?live` (with a view: traffic keeps moving). `window.game` exposes the running game.

Every phase, run all tests, capture and inspect iPhone-size screenshots and give the owner before/after pictures, untested items and a five-minute phone check. For visual phases, compare each important place with reference photos, record the three biggest differences, fix them and check again. Do at least two passes.

## State at handover

See [Phase 2 checks](docs/phase-2.md) for the map and [Phase 3 checks](docs/phase-3.md) for the streets, buildings, source limitations and two visual reviews. A desktop Chromium scan covering 2,771 sampled road positions reached 88 main calls, 113 total calls and 343,296 triangles. Estimated texture use was about 93 MB. Actual iPhone frame rate, sound, multi-touch and tilt need a phone test.

Known limits include estimated widths and untagged heights, approximate rooflines and ornamental details, one elevation per horizontal point, a dated map and occasional overlapping traffic in jams. Phase 4 is Prague 6. Pause for the owner's phone test before starting it.
