# Prague Drive

A free-driving 3D game set in Prague on a summer day, made for iPhone Safari in landscape.

Play: https://5274zpwnkr-dot.github.io/open-wrld-game-prague/

No build step: plain ES modules, Three.js 0.187.0 from a CDN, everything else generated in code.

- `?view=NAME` fixed viewpoints: bridge, castle, courtyard, karlova, orloj, square, dancing, theatre, wenceslas, malastrana, embankment, river, ring, tunnel, garage, cech, letna, bore, parking, palacky
- `?debug=1` frame rate, draw calls, triangles, textures
- `tools/` holds the automated checks (Node); the game itself does not need them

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
