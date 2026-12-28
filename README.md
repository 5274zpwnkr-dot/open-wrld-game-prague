# Prague Drive

A free-driving 3D game set in Prague on a summer day, made for iPhone Safari in landscape.

Play: https://5274zpwnkr-dot.github.io/open-wrld-game-prague/

No build step: plain ES modules, Three.js 0.187.0 from a CDN, everything else generated in code.

- `?view=NAME` fixed viewpoints: bridge, castle, square, dancing, theatre, wenceslas, malastrana, embankment, river, ring, tunnel, garage
- `?debug=1` frame rate, draw calls, triangles, textures
- `tools/` holds the automated checks (Node); the game itself does not need them

## Update 1

Slide across the left steering pad for proportional steering. Release to centre.
The garage has TC and ABS buttons. Green means enabled. Choices are saved on this device.
The left dial shows km/h, the right shows engine speed in thousands of rpm and gear.

Pavements and accessible grass are drivable. Look for gaps in hedges. The car
recovers to a road after entering the Vltava or leaving the terrain grid.
The debug overlay separates main-camera calls from the total including mirrors and shadows.

Run `node tools/test-freeroam.mjs` alongside the four existing Node checks to test
kerbs, open ground, collisions, gravity, landing and braking.
