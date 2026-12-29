# Prague Drive

A free-driving 3D game set in Prague on a summer day, made for iPhone Safari in landscape.

Play: https://5274zpwnkr-dot.github.io/open-wrld-game-prague/

No build step: plain ES modules, Three.js 0.187.0 from a CDN, everything else generated in code.

- `?view=NAME` fixed viewpoints: bridge, castle, courtyard, karlova, orloj, square, dancing, theatre, wenceslas, malastrana, embankment, river, ring, tunnel, garage
- `?debug=1` frame rate, draw calls, triangles, textures
- `tools/` holds the automated checks (Node); the game itself does not need them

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
