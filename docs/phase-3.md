# Buildings and streets

The street network, car handling and traffic rules are unchanged by this commit. It uses the centre from PR #3. The phone preview also includes the handling from PR #2. Review the Phase 3 commit separately while PR #3 remains open. Merge the centre map before the streetscape.

## What comes from the map

The [conversion notes](../data/README.md) describe the source, licence, accuracy and format of the 81,909-byte streetscape file. It brings the compressed map total to 1,538,850 bytes. All map requests stay on the game's own server. The game draws windows, shopfronts, enamel plates, stone, tram signs and every building in code.

The converter found 6,608 address pairs on the street named in the address. Of those, 6,495 appear on the 13,620 street-facing walls built by the game. The converter rejects shared walls and separates the colours of touching street façades within each district. The game estimates architectural details and building colours. A business name or sign in the game is scenery, not a directory or a driving instruction. Individual mapped trees and rows are supplemented by estimated planting.

## Desktop checks

The syntax check and the physics, map, streetscape, network, city, ring and ten-minute traffic tests passed. The city drive included 4,044 static obstacles. Both crash sweeps completed 200 cases without stuck cars, invalid coordinates, jumps, jitter or leaving the map. The traffic simulator still reports brief overlaps in queues. That is a known Phase 7 issue.

The new Node test opens all 191 local blocks, validates each address against its wall index, builds the full street and landmark geometry and checks coordinates, UVs and indices. It then unloads the geometry and verifies the skyline handoff. A failed block request in the browser kept the coarse model on screen and a subsequent successful request restored full detail.

The performance scan used desktop Chromium at 852 × 393 with a local copy of Three.js 0.187.0. It prepared detailed meshes before sampling, then counted the visible triangles and calls through the renderer's submission path at full detail. Traffic was present and the scan included a frame with reflections where available. The broader scan sampled one road position per segment. It does not cover every possible camera direction.

| Maximum | 464 samples | 2,771 samples | Busiest road in wider scan | Limit |
| --- | ---: | ---: | --- | ---: |
| Main calls | 87 | 88 | Holečkova | 100 |
| Total calls | 111 | 113 | Rašínovo nábřeží | 150 |
| Triangles including extra passes | 343,256 | 343,296 | Maiselova | about 350,000 |

There are 45 layers of 512 × 512 pixels, three more than in Phase 2. Estimated texture storage is about 93 MB including mipmaps, shadows and reflection buffers. The longest side is 2,048 px. Texture storage excludes geometry, the screen framebuffer and browser memory. The scan measures drawing work. Only a physical phone can confirm the frame rate, heat, memory pressure, multi-touch feel, tilt and sound in Safari.

In a separate 1.23 km streaming sweep over 1,400 updates, 27 blocks became detailed with no missing or doubled block and no loading errors. The last drive took 1.2 ms or less for 95% of streaming updates, but the slowest took 36 ms. With the previous software-rendered frame finished before the sweep, the 95th percentile was 1.1 ms, the 99th was 1.5 ms and the slowest update took 19.6 ms. These timings measure JavaScript streaming work only. The test machine sometimes paused in different parts of the loop. The phone test should check for occasional hitches.

The garage, settings and driving screen were rendered and inspected at 852 × 393, 852 × 340 and 667 × 375. The starting-point buttons measured 56 CSS pixels high at each size. Three simulated simultaneous touches activated throttle, steering and the handbrake, then released cleanly.

## Two visual reviews

Each row records the three largest issues found in the initial comparison and the next three after the first set of changes. The final column describes the follow-up changes and what was checked again in the game. Use `?view=NAME` for the fixed cameras. The preview gallery pairs images with the same camera in each version.

We used the [credited open photos from Phase 2](phase-2.md#photo-references), plus the additional references below. Direct Wikimedia access was blocked. The individual theatre, concert hall, museum and square views marked † had no dedicated matching photo available. We used the mapped footprints, wider panoramas where visible and in-game views for those checks. Individual apartment elevations and shops were compared by district style. These limitations preclude a building-by-building photo match.

| Place | First comparison and changes | Second comparison | Follow-up and recheck |
| --- | --- | --- | --- |
| Nerudova and Malá Strana | Flat trim, plain doors and a uniform roof edge led to projecting surrounds, entrance steps and chimneys. | Repeating shop signs, oversized gables and coarse paving. | Changed the shop sequence, narrowed the gables and laid smaller mosaic stones. The slope and entrance numbers remain visible. |
| Celetná and Old Town | Repeated arcades, missing addresses and shallow upper windows led to separate bays, red/blue plates and projecting sills. | Adjacent identical shop names, excessive window glow and little plaster variation. | Mixed bays, reduced the warm tint and assigned distinct colours across touching façades. Checked both sides toward the gate. |
| Josefov and Pařížská | Flat upper storeys, few railings and a generic synagogue led to bay windows, balconies and a district palette. | The synagogue still lacked its steep roof, stepped gable and lower perimeter. | Added a separate nave, masonry steps and lower arched bays. Checked from Maiselova and the avenue. |
| Hradčany and Golden Lane | Shops in small houses, oversized openings and uniform heights led to a residential profile, local roof data and low entrances. | Full-height arched doors, large panes and generic trim remained. | Painted four cottage fronts with smaller windows, wood panels and lintels. Checked the red and blue plates beside them. |
| Castle and St. Vitus | Tower on the wrong side, weak roofline and a plain transept led to repositioning the bell tower, added pinnacles and the Golden Gate. | Duplicate courtyard wings, a blocked view and an empty portal. | Kept the mapped courtyard, changed the camera and added portal recesses and mosaic figures. Checked from the forecourt and across the Vltava. |
| Charles Bridge | Narrow piers, undecorated plinths and smooth tower corners led to wider piers, bronze panels and projecting stonework. | Missing gold details, shallow tower sculpture and little contrast at the coping. | Added gold accents, figure niches and darker stone. Checked the deck in both directions. The sixteen spans remain evenly spaced approximations. |
| Old Town Hall and Orloj | Duplicate dial, missing projecting chapel and plain clock frame led to a single south dial, an eastern chapel and sculpted framing. | Camera clipping, disconnected hall frontage and plain tower corners. | Moved the camera into the square, joined the wing to the tower and added corner mouldings. Both dial views are clear. |
| Týn and Old Town Square | Short towers, narrow turret rings and a weak central gable led to taller spires, wider turrets and additional pinnacles. | Generic school block, missing double gable and plain ground floor. | Added the stepped pair of gables, a row of arches and regular window bands. Confirmed the black spires rise behind the school. |
| Powder Tower and Municipal House | Bright stone, squat proportions and plain outer piers led to darker masonry, a narrower taller tower and carved bands. | The neighbouring frontage lacked a dome, arches and a figured entrance. | Added a copper crown, a glazed arcade and a recessed panel. Checked the approach through the gate. |
| St. Nicholas | The bell tower was too close to the nave, the belfry lacked louvres and the drum looked residential. | The apse still had apartment windows, low openings and an obstructed view. | Moved the tower towards its mapped footprint, modelled tall arches and changed the viewpoint to the south side. The drum, corner and bell openings are visible together. |
| Dancing House and embankment | Thick glass waist, pale mullions and regular wire crown led to a stronger curve, darker grid and crossed metal strands. | Shallow projecting windows, vertical supports and an overly round crown. | Deepened the boxes, splayed the legs and varied the wire radius. Checked the two towers against the embankment view. |
| National Theatre † | Two plain annexes, short rear wing and absent forward loggia led to an extended plan, stepped frontage and portico. | Black doorway panels, bare balcony and foreground wall clipping. | Added glass and ironwork and moved the camera onto Národní. Checked the river elevation and the columned end. |
| Rudolfinum † | A generic block lacked a projecting entrance, long gallery and roof sculpture. Built separate wings, a colonnade and statues. | An OSM half-metre structure obscured the steps, the upper arches were dark and a tree hid the middle. | Replaced the low structure with steps, added glazed panes and moved the camera. The two rows of arches are now visible. |
| National Museum and Wenceslas Square † | Narrow front, missing rear courts and shallow stair led to a wider façade, two wings and a larger terrace. | Blank central plinth, faint lower windows and a tree across the dome. | Recessed the central arches, added stone steps and side openings and checked from the carriageway beside the statue. |
| Charles Square † | Flat apartment fronts, sparse street furniture and plain pavement edges led to balconies, mapped benches and kerbs. | Repeated storefronts, strong shop glow and large paving patterns. | Adjusted the shop sequence, reduced the glow and tightened the mosaic. Checked the park and street sides from the driving camera. |

### Additional open photographs

* [Municipal House](https://commons.wikimedia.org/wiki/File:Municipal_House_Prague_2026.JPG) by Mike is Michi, CC BY-SA 4.0
* [Golden Lane](https://commons.wikimedia.org/wiki/File:Zlat%C3%A1_uli%C4%8Dka,_Pra%C5%BEsk%C3%BD_hrad_\(04-2026\)_01.jpg) by Skot, CC BY-SA 4.0
* [Wallenstein Garden](https://commons.wikimedia.org/wiki/File:Wallenstein_garden_pond_-_panoramio.jpg) by Qaalvin, CC BY 3.0
* [Klementinum](https://commons.wikimedia.org/wiki/File:Klementinum_%E2%80%93_pr%C5%AF%C4%8Del%C3%AD_z_Mari%C3%A1nsk%C3%A9ho_n%C3%A1m%C4%9Bst%C3%AD.jpg) by Skot, CC BY-SA 4.0
