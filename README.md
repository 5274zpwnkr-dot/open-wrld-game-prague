# Prague Drive

A free-driving 3D game set in Prague by day and night, made for iPhone Safari in landscape.

[Play Prague Drive](https://5274zpwnkr-dot.github.io/open-wrld-game-prague/?v=7.6)

The game uses plain ES modules and Three.js 0.187.0 from a CDN. There is no build step. Art and sound are generated in code. The street data ships with the game.

- `?view=NAME` fixed viewpoints: bridge, castle, courtyard, karlova, orloj, square, dancing, theatre, wenceslas, malastrana, embankment, river, ring, tunnel, garage, cech, letna, bore, parking, palacky
- `?debug=1` frame rate, draw calls, triangles, textures
- `tools/` holds the automated checks (Node); the game itself does not need them

## Update 7.6 · Braking, steering and graphics

Steering responds faster at town speeds. At higher speeds, small steering
inputs make gentler corrections. Full lock is still available. Under heavy
braking, more force goes to the loaded axle. ABS leaves grip for steering
and helps steady the car in a turn. Keep holding the brake after a stop
to reverse, or release and press again to back up straight away.

Dry stopping distances in the game from 100 km/h on level asphalt with ABS
enabled, measured by `node tools/test-traction.mjs`

| Car | Update 7.5 | Update 7.6 |
| --- | ---: | ---: |
| Golf GTI | 45.4 m | 33.4 m |
| RS 6 Avant | 41.8 m | 31.0 m |
| 911 GT3 | 35.9 m | 27.7 m |

The three cars have rounder bumper corners, more pronounced wheel arches
and curved roof profiles. Parked cars and traffic use rounder shapes too.
Shadows follow the direction of the sun with a 1280 × 1280 shadow map.
Each player car has four tyre contact shadows. Nearby traffic casts
sun shadows at Q0 in daylight outside lite mode.

At full quality on an 852 × 393 display, the HDR scene now renders at
1704 × 786. The adaptive system can still lower resolution and effects
under load. Use the phone checks below to compare performance.

## Update 7.5 · iPhone performance

A steady 39 FPS now lets the game keep reducing graphics work. It first
lowers resolution, then updates reflections less often and draws fewer
weather particles (Q1), skips HDR bloom and limits distant detail (Q2),
and finally targets at most nine traffic cars (Q3). Nearby and visible
cars stay until they can leave unseen. Q0 is the normal effects setting.
Four consecutive samples near 30 FPS pause further cuts for phones that
may be in Low Power Mode. Sampling continues so the game can respond
when the rate changes. Quality returns gradually above 50 FPS.

### Repeatable phone checks

[Riverside](./?bench=river&at=-86,190,0&hour=12&weather=clear) ·
[Old Town](./?bench=oldtown&at=-51,-25,90&hour=12&weather=clear) ·
[Rain at night](./?bench=rain&at=-86,190,0&hour=23&weather=rain)

1. Open a scene on the served game in landscape. Keep the same car,
   camera, traffic setting and Low Power Mode across runs.
2. Leave the car still. After a three-second warmup, the game records
   15 seconds of active play. Screenshot the result. Reload to repeat.
3. Compare the median of three runs on the same device. At 60 FPS the
   frame budget is 16.7 ms. The p95 time is the cutoff for the slowest
   5% of frames. Lower is better. Check the ending resolution and quality
   alongside FPS. Peak counts include the busiest sampled frame for each
   metric, which can differ between metrics. Runs with fewer than 20
   frames omit FPS and p95 and show “Too few frames”.

Add `&still` to hold resolution and effects at startup quality. The scene
detail budget remains active. Add `&bench=NAME` to other game URLs to
measure a custom view or drive. The report stays on screen and is available
as `window.game.benchmark`. No results are sent anywhere.

### Automated performance checks

```sh
node tools/test-quality.mjs
node tools/test-benchmark.mjs
THREE_DIR=/path/to/node_modules/three node tools/benchmark.mjs
```

The first two commands use Node only. The last uses the same Playwright
setup as `tools/shot.mjs`, with Three.js 0.187.0 and Chromium. It prints
one JSON record per scene. Pass scene names to run a subset, for example
`node tools/benchmark.mjs river rain`. Defaults are 852×393 and device
scale 3. Set `W`, `H`, `S`, `STILL=1`, `SHOTS=/tmp/shots` or
`CHROMIUM_PATH` as needed. Chromium uses software rendering here. Use it
to check rendering counts and the report, and measure FPS on the phone.

## Update 7 · Old Town

[Drive Karlova](./?v=7.0&at=-51,-25,90&hour=12&weather=clear) · [Rain at night](./?v=7.0&hour=23&weather=rain) · [Snow at noon](./?v=7.0&hour=12&weather=snow) · [Charles Bridge at sunset](./?view=bridge&hour=18.75&weather=clear)

From Charles Bridge, follow Karlova past Liliová, Husova and Jilská
towards Old Town Square. Turn north on Husova to explore the lanes
towards Josefov. Tap the minimap and **＋ Old Town** for a closer view.
Tap a road to preview directions, then **Navigate**. **− Whole city**
returns to the full map. When driving without guidance, a red enamel
sign briefly shows the street name after a turn.

The road network now has 216 stretches between 128 junctions. The
embankments change names along the way. All three player cars have
reshaped wings, glass, door pulls and lights fitted to the curved body.
Parked and moving vehicles share new panel details and wheel shapes.
Granite fans, drainage courses and road wear are generated at startup.

### Map data and scale

Street data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
The adapted street database is available as editable source in
[oldtown.js](./src/oldtown.js) and [roads.js](./src/roads.js), distributed
under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
The reference was the 1 July 2019 [BBBike Prague extract](https://download.bbbike.org/osm/bbbike/Prag/)
([archived copy](https://github.com/TomasHubelbauer/js-protobuf/blob/c62f51aedfa459955df4a0fb2850deae4dcefc24/Prag.osm.pbf)).
No map service is contacted during play.

Selected Old Town street centrelines were projected around 50.0872° N,
14.4205° E, fitted to the game's existing river crossings, gates and
squares, and simplified into curves. Short junctions are combined and
some lanes are widened for two cars. Other districts remain hand-built.
Free driving includes pedestrian areas and permits travel in either
direction. Street access, traffic and signs are for play only.

### Start a drive

1. Choose a car and paint in the garage. Tap the **clock** for clear skies,
   clouds, rain, fog or snow. Choose a time with the slider or a preset.
   **Cycle on** advances one game minute each second you drive. Tap it to
   hold the time fixed. **Done** saves the chosen settings on this device.
   A new game defaults to a clear noon with the cycle running.
2. Tap **Drive**. Slide the steering pad left and right. Use the accelerator,
   brake and handbrake together as needed. Hold the brake at a stop to reverse.
   The camera button switches between chase, bonnet and cockpit. The car
   button returns to the garage without moving your car to a different road.
3. Tap the **minimap** to pause. Choose one of 15 destinations or tap
   anywhere on the map, then **Navigate**. The turquoise line follows
   the road network to the nearest street. Instructions update after a
   missed turn. Reopen the map to change the destination, end guidance
   or choose a **Quick start**. A quick start moves the car and clears GPS.
4. Explore the squares, courtyards and parks. The dashed map edge marks
   the end of the driving area. A distance warning appears in the last
   110 metres. Crossing the edge returns you to a road.

### Weather, scenery and traffic

- The sky, shadows, river reflections, fog and street lighting follow the
  clock. Headlights switch on at dusk, in bad weather and under cover.
  Wipers clear the cockpit glass in rain and snow. Wet and snowy roads
  affect grip, braking and traffic speeds. Covered roads stay dry.
- Listen for the river, passing tyres, weather and tram bells. Four launches
  sail on the Vltava. South of Palackého most, a rail shuttle crosses between
  Smíchov and Podolí above two driveable underpasses. Look for an express
  bus on the ring and occasional cars pulling over on wide streets.
- The compressed map covers about 42.4 km of roads.
  Pankrác and the Ruzyně terminal are distant scenery beyond the ring.
  Routes and schedules are designed for the game. GPS uses the car's
  position in the game and needs no location permission.

### Checks

Run the four original checks after changes, plus the feature tests.
The browser runs the game directly from this folder.

```sh
sh tools/check.sh
node tools/test-physics.mjs
node tools/test-network.mjs
node tools/test-ring.mjs
node tools/test-traffic.mjs 10
for test in freeroam mobility cars render climate navigation traction transit streets
do
  node "tools/test-$test.mjs"
done
```

For reproducible views, combine `?view=bridge` with `&hour=18.75` or
`&weather=rain`. An explicit hour fixes the clock. The five weather
values are `clear`, `cloudy`, `rain`, `fog` and `snow`. Use `?debug=1`
to see the main draw count, total calls and triangles.

## Update 5.5

[Play v5.5](./?v=5.5) or use the following fixed camera views to inspect the graphics.

- [Karlova](./?view=karlova) has raised stone arches, carved keystones,
  brass handles, lanterns and awning supports. The closest details use the
  existing facade batches. Look for Gothic ribs on the gate towers and
  timber ice guards at the piers of [Charles Bridge](./?view=river).
- The city material uses the existing painted colours with normal,
  roughness and metalness maps generated at startup. The three properties
  share a single 128 × 128 texture array with one layer per surface.
- The Vltava has rippled planar reflections. The [car selector](./?view=garage)
  and [Letná car park](./?view=parking) share a second mirror for the
  polished deck and floor. Only the player car and local garage fixtures
  enter this mirror.
- [Tunnel lamps](./?view=tunnel), signals and bright highlights bloom in
  linear HDR. The blur runs at a quarter of the scene width and height.
  The four finishing draws count towards the main picture. The display
  curve gives daylight warm highlights and cool shadows.
- Volumetric fog samples density and sunlight along each viewing ray.
  The [river vista](./?view=embankment) shows how the distant hills fade.

The game adapts resolution and detail range. On devices without renderable
half-float colour, or under sustained load, the direct path skips HDR bloom
and keeps the colour grade. Use [lite mode](./?lite) to force this path.
Use [debug mode](./?debug=1) to see draw calls and triangles.

Run `node tools/test-render.mjs` to check the packed material maps and
the removal and return of close facade details. The game still has no
build step or downloaded art assets.

## Update 5

Tap the camera button to cycle through chase, bonnet and cockpit views.
The game remembers your choice. Each car has its own dashboard, rotating
steering wheel, live instruments and a second speed and gear display that
stays visible through turns. The interiors are stylised.

- Front and rear tyres respond separately to loose ground, cobbles and
  loss of contact. The two turbo engines build boost under load. Gear
  changes briefly ease the drive torque.
- The sound follows engine speed, boost and shifts. Listen for changes
  between the cabin and outside, and between cobbles and loose ground.
- Impacts dent and scuff the body where the car made contact. The damage
  is cosmetic. It stays with each car across paint and car changes in
  the current session. **Reset** repairs the current car and returns it
  to the road. Automatic recovery also repairs it.

Run `node tools/test-cars.mjs` to check tyre contact, turbo response,
local damage, repairs and engine waveforms for all three cars.

## Update 4

Choose **Traffic** in the garage to cycle through Light, Normal and Busy.
Your choice is saved on the device. It controls the number of nearby cars.
Trams and people are present at every density.

- Drive north from the usual riverside start to meet tram 17. Lines 7, 9,
  17 and 26 run on short sections of the compressed game map. Each has
  one bidirectional tram, stops at shelters and changes ends at the terminal.
  These services use game timing and routes, with no live transit data.
- Tap the minimap and choose **Štefánikův most** to see a signal-controlled
  crossing before the tunnel. There are 18 controlled junctions. Drivers
  brake at the lines and pedestrians have a separate crossing phase.
- People walk along clear stretches of pavement. They can wait or retreat
  from an approaching vehicle. They have no solid collision bodies.
  The player can drive through a red light. Poles and trams are physical.

Run `node tools/test-mobility.mjs` to check both signal directions, tram
stops, turnarounds, blocked tracks and pedestrian movement.

## Update 3

Tap the round map during a drive to pause and see your position. Tap the
cross to resume or choose one of four starting points.

- **Čechův most** looks towards the red metronome on Letná hill. Turn at
  the embankment for the riverside drive.
- **Štefánikův most** leads straight through the lit Letenský tunel. Take
  the next left towards Letná and Dejvice or turn right for Holešovice.
- **Garáže Letná** leads down to a parking floor with marked bays. Drive
  out the other side or try reversing into a space. The car selection
  screen is still available from the car icon.
- **Palackého most** heads west to Lidická and the new Smíchov streets.

The connected network now covers 39.28 km in game coordinates. The street
layout is hand-drawn at a compressed scale. Some streets and junctions
differ from Prague. The terrain above the underground routes is scenery.

The game still builds the whole map at startup. The existing tiles now
have a third level of detail for distant buildings. Traffic outside the
camera view skips drawing but continues driving. The browser check in
`tools/test-city.mjs` now drives every car through the garage and tunnel
in both directions and into and out of a bay.

## Update 2

[Drive along Smetanovo nábřeží](./?v=2.1&at=-87,145,0). Head towards the
bridge tower. About 35 metres ahead, turn right between the green door
and the bookshop to enter a cobbled courtyard. All three cars fit through
each of the 12 new passages. Some courtyards are dead ends.

Other views include [Malá Strana](./?view=malastrana), [Karlova](./?view=karlova)
and the [Astronomical Clock](./?view=orloj). Open the main play link to drive again.

The street names come from the game map. Addresses, shops, signs and transit
displays are illustrative. The city still uses the original compressed layout.
All the new artwork is painted in code and shares the existing texture array.

To check the open passages, load `?quiet&at=-86,190,0` and run
`(await import('./tools/test-city.mjs')).checkCity(game)` in the browser console.
The test also checks the Hradčany gap, passage walls and solid house fronts.

## Update 1

Slide across the left steering pad for proportional steering. Release to centre.
The garage has TC and ABS buttons. Green means enabled. Choices are saved on this device.
The left dial shows km/h, the right shows engine speed in thousands of rpm and gear.

Pavements and accessible grass are drivable. Look for gaps in hedges. The car
recovers to a road after entering the Vltava or leaving the terrain grid.
The debug overlay separates main-camera calls from the total including mirrors and shadows.

Run `node tools/test-freeroam.mjs` alongside the four existing Node checks to test
kerbs, open ground, collisions, gravity, landing and braking.
