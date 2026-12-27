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

Left out of version 1 on purpose: races, timers, AI opponents, police, moving trams, pedestrians, weather, day/night, visible crash damage, multiplayer. Add these only when the owner asks.

## Hard rules

- Plain ES modules, no build step, no framework. The files in the repository are the website.
- Three.js is pinned to 0.187.0 through the import map in `index.html`. The version is also in the `modulepreload` link there and in `tools/shot.mjs`.
- No external assets: models, textures and sounds are all made in code.
- Relative paths with exact upper/lower case. Keep `.nojekyll`.
- `physics.js`, `traffic.js` and `roads.js` must not use Three.js or the page, because the tests run them in Node.
- Avoid creating objects every frame. Free graphics memory when switching cars.
- Limits in the heaviest view: 100 draw calls for the main picture, 150 including shadows and reflections, about 350,000 triangles, about 100 MB of textures, no texture side over 2048 px. If over, cut reflections, distant props, shadow size and traffic first; landmarks last.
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
| City building | `world.js`, `blocks.js`, `lots.js`, `buildings.js`, `landmarks.js`, `bridges.js`, `roadmesh.js`, `props.js`, `kit.js` |
| Geometry, surfaces, light | `geo.js`, `layers.js`, `paint.js`, `textures.js`, `shaders.js` |
| Player cars | `physics.js` (handling, `SPECS`), `cars.js` (shape), `carpaint.js` (painted details) |
| Traffic | `traffic.js` (behaviour), `trafficview.js` (drawing) |
| Controls, screen, sound | `controls.js`, `ui.js`, `hud.js`, `garage.js`, `audio.js`, `views.js` |

Two automatic helpers in `main.js`: `adapt()` lowers or raises sharpness from the frame rate, and `budget()` shortens the detail distance (`world.farScale`) when a view is too heavy.

## Run and check

Serve the folder with any static web server, for example `python3 -m http.server`. Node 22 runs the tests; nothing needs installing for these:

```sh
sh tools/check.sh                 # syntax; prints nothing when all is well
node tools/test-physics.mjs       # 0-100 and top speed of each car
node tools/test-network.mjs       # a robot drives every road, then 200 crashes
node tools/test-ring.mjs          # flat-out laps of the ring road
node tools/test-traffic.mjs 10    # 10 simulated minutes per situation: jams, ramming
```

`test-network` prints a report instead of pass/fail: `stuck` must be empty and `outside`, `nan`, `jitter` and `jump` must be 0.

Screenshots need Playwright with Chromium, and a local copy of the `three` 0.187.0 npm package. `tools/shot.mjs` looks up Playwright from the global install, and its built-in path for Three.js does not exist on other machines, so always set `THREE_DIR`:

```sh
THREE_DIR=/path/to/node_modules/three node tools/shot.mjs OUTDIR bridge=view=bridge castle=view=castle
```

Address options: `?view=NAME` (bridge, castle, square, dancing, theatre, wenceslas, malastrana, embankment, river, ring, tunnel, garage), `?at=x,z,headingDegrees` (skip the garage), `?cam=x,y,z,tx,ty,tz,fov`, `?debug=1` (frame rate, draw calls, triangles), `?quiet` (no traffic), `?still=1` (fixed sharpness), `?live` (with a view: traffic keeps moving). `window.game` exposes the running game.

After a visual change, look at the affected views at 852x393. After a change to roads, props or physics, run all the tests.

## State at handover

Measured at 464 spots along the roads: at most 344,000 triangles and 110 draw calls in total; about 88 MB of graphics memory for textures. These counts came from a desktop browser. Frame rate, tilt steering and sound have not been measured on a real iPhone.

Known weak spots:

- Parked cars are simple up close.
- The castle looks small from the river.
- After about 9 seconds in a jam, a traffic car may pass through another one.
- The big squares feel empty.

The owner likes the game but says it still needs a lot of work. Ask which things to improve first.
