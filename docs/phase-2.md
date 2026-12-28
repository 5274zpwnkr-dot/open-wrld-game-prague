# Prague centre checks

The comparison uses identical bounds and scale. The game panel draws streets from the JavaScript driving graph and buildings from the compressed block files. The reference panel reads the original OSM ways and areas independently. Footpaths, steps and disconnected fragments account for many of the visible differences. The [data notes](../data/README.md) include source dates, licences, estimates and a command for reproducing the comparison.

## Performance

The map files total 1,456,941 bytes. The base file is 954,975 bytes. Each of the 191 additional blocks is at most 8,300 bytes. The game keeps the street surface and simplified skyline available while replacing local blocks. A failed detail request keeps the previous skyline and can retry.

In desktop Chromium, a scan of 464 evenly sampled road segments at 852 × 393 counted the geometry submitted for the main camera, shadows and reflections. For this scan the detailed meshes were prepared ahead of time, visibility was evaluated at full detail, and calls were counted without drawing the pixels. The three peaks occurred at different locations.

| Measure | Observed maximum | Project limit |
| --- | ---: | ---: |
| Main calls | 84 on Hládkov | 100 |
| Total calls | 106 on Hořejší nábřeží | 150 |
| Triangles across passes | 300,331 on Maiselova | about 350,000 |
| Texture storage | about 89 MB | about 100 MB |
| Largest texture side | 2,048 px | 2,048 px |

Texture storage is an estimate from WebGL allocation sizes, mip levels and the reflection buffers. It excludes geometry, the display framebuffer and browser memory. A separate set of fully rendered screenshots covered the 14 centre views and the original circuit. The highest recorded total in that set was 221,392 triangles at the Powder Tower. These measurements do not establish the frame rate on a phone.

A synthetic sweep crossed 1.23 km in 1,400 updates. Across 27 detailed blocks the 95th percentile time spent in the streaming update was 1.0 ms and the slowest update took 4.7 ms. The sweep checked that one version of each nearby block was visible. It found no missing or doubled blocks. A separate failed request test held one block back, checked its fallback and verified recovery. This test excludes drawing, network latency on the phone and GPU uploads. An earlier, much coarser 250-update stress run had a long frame over 30 ms. A stutter-free drive on mobile hardware remains unverified.

## Playability

Ran the syntax check, physics, street, obstacle, ring and traffic tests plus the map checks. Repeated the driving tests with the separate Phase 1 handling patch applied locally. All 5,542 approaches and 200 crash recoveries passed each street sweep, including the sweep with 4,040 static obstacles. The RS 6 reached 304 km/h and the 911 reached 317 km/h in the circuit test. All four ten-minute traffic scenarios passed their existing thresholds. Small overlaps and forced movement through jams can still occur.

Inspected the garage, route picker and driving screen at 852 × 393, 852 × 340 and 667 × 375 CSS pixels. Three synthetic simultaneous inputs registered and released. Real iPhone Safari, sound, physical tilt, heat, mobile download speeds and sustained frame rate still need a device check.

## Visual review

For each row, the first pass records three differences or problems. The second pass records the changes and what the next screenshots showed. The last column covers the final corrections and remaining limits. The landmark models are carried over from the original game. Rebuilding the architecture is a separate phase.

| Place | First pass | Second pass | Final check |
| --- | --- | --- | --- |
| Charles Bridge | Floating hill silhouettes, parapets following centreline fragments, bare banks | Added background relief, followed the mapped deck and added bank railings. The camera sat against a statue, some railings crossed bridge approaches, and the skyline looked too flat. | Centred the view, cleared railings around deck ends and raised the existing cathedral silhouette. Statue detail remains simplified. |
| Castle and Hradčany | Floating hillside blocks, roof returns exaggerating slopes, crowded cathedral outline | Filled in the distant hillside, filtered the radar and tested the castle from the river and forecourt. The skyline still competed with the spires, the hill had excess cross slope, and distant walls ended above the underlay. | Adjusted cathedral scale, levelled roads across the hill and extended foundations. Distant wings are still coarse. |
| Old Town Square and Orloj | Missing Hus monument, paving over its island, camera overlooking the square centre | Placed the existing monument at its OSM location, preserved inner rings and moved the view. Foreground shops, tower framing and open paved space still differed from the photos. | Changed the clock view and street-facing ground floors, then checked both cameras. The square is still quiet and the clock is a simplified model. |
| Malá Strana | Camera inside U Petržilků, sloping crossroads, hidden bell tower | Moved out to the road and filtered the ground. A corner building still hid the church, the road leaned sideways and the roofline dominated. | Repositioned the camera at the junction, reduced road cross slope and checked the tower and dome. The lower church is partly hidden by real neighbouring footprints. |
| Josefov | Pařížská looked like a narrow strip, parking was absent, the street lacked its tree line | Added kerbside space, parked cars and a procedural avenue. The pavement appeared broad, doors were missing on some frontages and cars sat close to the moving lane. | Extended the shopfront range and checked the lane, parking and trees. Individual tree and parking positions are estimates. Synagogue images are neighbourhood references only. |
| Powder Tower | Camera inside a building, front blocked by thin walls, approach hard to read | Moved the camera and preserved a clear gate. The left edge still clipped the façade, the view was off axis and the tower was small. | Moved closer and realigned the view. The adjacent Municipal House is still generic. |
| Embankment and Dancing House | Split bridge deck, steep bank, missing quay railings | Used the OSM bridge polygon, tapered bank height and added railings. Railings extended across ramps, paving seams showed at forks and the cross slope was excessive. | Cleared bridge mouths, filled road ends and reduced cross slope. Uneven paving patches remain at divided junctions. |
| National Theatre | Pavilion obstructing the view, shop textures on theatre wings, roadway ending at a railing | Checked the deck, moved the viewpoint and adjusted the wings. A lamp blocked the roof, the pavilion was still prominent and railing ends reached the junction. | Moved past the pavilion, changed the wing finish and excluded bridge ends from railing placement. Checked against the river panorama and OSM. A matching close-up was unavailable. |
| Wenceslas Square | One paving colour, missing planted medians, few cues to the driving lanes | Retained the islands in the polygon. Narrow beds still vanished on the 12 m grid, carriageways blended in and the statue was too distant. | Drew small planted areas separately, differentiated the carriageways and kept the statue in a permanent batch. Checked against OSM. No matching street photo was available. |
| Charles Square | Park edge stepped at the grid, sparse street-facing detail, sharp road joins | Rechecked the mapped park and streets. Intersections still had slivers, some façades lacked street-level textures and junction grades were uneven. | Filled joins, extended the street-level texture range and checked the drive beside the park. The park is sampled on the ground grid. No matching street photo was available. |

## Photo references

Only the game renders and map data are used in play. These photographs were studied as references. The links go to the original Wikimedia Commons file pages.

* [Prague Castle and Mala Strana across the Vltava](<https://commons.wikimedia.org/wiki/File:Prague_Morning_(Explored)_-_Flickr_-_%5Erboed_(1).jpg>) · R Boed, CC BY 2.0
* [Prague bridges and Old Town panorama](<https://commons.wikimedia.org/wiki/File:Prague_City_Panorama_from_the_Charles_Bridge_Tower_-_panoramio.jpg>) · Jhellingman, CC BY-SA 3.0
* [Old Town Square and Tyn Church](<https://commons.wikimedia.org/wiki/File:Prague_Old_Town_Square,_Czech_Republic_-_Oct_2010.jpg>) · Diliff, CC BY-SA 3.0
* [Prague Castle and St Vitus Cathedral](<https://commons.wikimedia.org/wiki/File:Prague_Castle_from_Charles_Bridge,_August_2025.jpg>) · Kawon Kez Sel, CC0
* [Astronomical Clock on the Old Town Hall](<https://commons.wikimedia.org/wiki/File:Prague_Town_Hall_Clock_2021_16.jpg>) · Scotch Mist, CC BY-SA 4.0
* [Powder Tower at the edge of Old Town](<https://commons.wikimedia.org/wiki/File:2014-_The_Powder_Tower_or_Powder_Gate_(Pra%C5%A1n%C3%A1_br%C3%A1na)_Prague,_Czech_Republic_(_Ank_Kumar_)_01.jpg>) · Ank Kumar, CC BY-SA 4.0
* [Old-New Synagogue in Josefov](<https://commons.wikimedia.org/wiki/File:Old_New_Synagogue-_Jewish_Town_Hall_(Prague).jpg>) · Yair Haklai, CC BY-SA 4.0
* [St Nicholas Church in Mala Strana](<https://commons.wikimedia.org/wiki/File:Church_of_Saint_Nicholas_in_Mal%C3%A1_Strana_03(js).jpg>) · Jerzy Strzelecki, CC BY-SA 3.0
* [Dancing House by the Vltava](<https://commons.wikimedia.org/wiki/File:Dancing_House,_Prague_(5651359716).jpg>) · Pedro Szekely, CC BY-SA 2.0
* [Rasinovo embankment and Jirasek Bridge](<https://commons.wikimedia.org/wiki/File:Praha_-_Ra%C5%A1%C3%ADnovo_n%C3%A1b%C5%99e%C5%BE%C3%AD_-_Jir%C3%A1sk%C5%AFv_most_over_the_Vltava_River_-_View_West.jpg>) · Txllxt TxllxT, CC BY-SA 4.0
* [Prague Castle from Manes Bridge](<https://commons.wikimedia.org/wiki/File:Prague_Castle_and_Charles_Bridge,_Czech_Republic_-_Diliff.jpg>) · Diliff, CC BY-SA 3.0
* [View over Prague bridges from Letna](<https://commons.wikimedia.org/wiki/File:Vltava_letna_park.jpg>) · Herman Rosefield, CC BY-SA 4.0
* [Statues on Charles Bridge](<https://commons.wikimedia.org/wiki/File:Prague_Charles_Bridge_2021_25.jpg>) · Scotch Mist, CC BY-SA 4.0
