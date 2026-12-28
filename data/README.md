# Prague centre map

**© OpenStreetMap contributors**. This directory contains a derivative database under the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [OpenStreetMap copyright and attribution](https://www.openstreetmap.org/copyright). The compressed files and the scripts in `tools/` are available with the game. The map is a July 2019 snapshot, intended for play. Streets and access rules have changed since then.

The base elevation is NASA JPL [SRTM Global 1 arc second, version 3](https://doi.org/10.5067/MEaSUREs/SRTM/SRTMGL1.003), public domain. The game uses a filtered ground estimate with the Vltava as its zero level. Radar picks up trees and roofs. Bridge grades, quays, island edges and road cross slopes are adjusted for driving. It is not an engineering survey.

## Reproduce the database

These are source downloads for maintainers. During play the game only requests map files from its own `data/` directory.

* [Prag.osm.pbf](https://raw.githubusercontent.com/TomasHubelbauer/js-protobuf/54ef55c49e591436006b5038678d12b73de503ec/Prag.osm.pbf) is the archived OSM extract. Its SHA-256 is `7f6379fe21dcbb4640be2a3a4f606f4148d75207f390aa2d1d32827226161da9`.
* [N50E014.tif](https://raw.githubusercontent.com/fafa1899/SRTM/ca55382f76ab4c7d183ff2db05d7e6ee8805837e/SRTM-GL1/Eurasia/N50E014.tif) is the archived NASA tile. Its SHA-256 is `274944365c3eeb76c51759e5acf7b692b3d52bd8f18062e69761681d1c371583`.

The site needs no build step. To regenerate the data, use Python with osmium 4.4.0, Shapely 2.2.0, NumPy 2.3.5, SciPy 1.17.0 and Pillow 13.0.0. Run the following in the project root, substituting the paths to those downloads. The last command also requires Node and the DejaVu Sans fonts.

```sh
python3 tools/import_map.py Prag.osm.pbf N50E014.tif
python3 tools/streetscape.py Prag.osm.pbf
node tools/test-map.mjs
python3 tools/compare_map.py Prag.osm.pbf layout.png
```

## Coordinates and contents

The 4,224 × 3,168 m crop uses local east and south metres. The origin is 50.083° N, 14.410° E. Each longitude degree is 71,572 m and each latitude degree is 111,230 m in this local approximation. Projected street and footprint coordinates are rounded to decimetres.

* `centre.bin` contains gzip-compressed JSON. It holds the street graph, water, parks, square and district polygons, bridge cross sections and outlines, tram tracks, stops, tree points, simplified buildings and the ground grid. See `tools/streets.py` for the street record and flags.
* `blocks/C-R.bin` contains the precise rings of buildings in a 264 m cell, with courtyards. Each entry is a skyline index and an array of rings, exterior first. A building belongs to exactly one cell, even when it extends across an edge. Skyline records retain the osmium area ID, representative point, levels, height, roof height, style bits and simplified outline.
* The 12 m terrain grid is interpolated from the coarser original measurements. Heights are in centimetres. Shore cells are clipped against the mapped river polygons. The distant hills use a separate 132 m grid.
* The road graph uses shared OSM node IDs. Isolated fragments, private driveways, most paths, steps and long tunnels are omitted. The height field supports one driving surface at a given location. Bridges over other streets, covered passages and access restrictions are approximate. The player can explore pedestrian streets and squares. Ordinary traffic sticks to a smaller set of through streets.
* Seven of the 2,771 segments carry a numeric width tag. The remaining widths use mapped lanes including embedded tram lanes, then road class. Bridge widths also use OSM deck cross sections. There are 135 explicit building heights and 6,129 tagged floor counts, with 26 buildings having both. Where height is missing, the game estimates it from floors or a stable fallback. The game estimates missing roof forms and chooses façade colours and parked vehicles procedurally. The landmarks use hand-built geometry aligned to the map.
* The original fast circuit is a separate arcade map, available through garage settings. It is fictional and has no geographic connection to this database.


## Street details

Run `tools/streetscape.py` after rebuilding the centre. It reuses the same PBF and the exact vertex order in the shipped block files. Commit `streetscape.bin` with that generation of the map. This gzip-compressed JSON file is part of the same ODbL database. It adds 81,909 bytes.

* `houses` is indexed by the skyline index. The fields are district code, roof type, roof material, street-facing walls and plaster palette index. See the converter for the district and roof code lists. Roof material 1 denotes grey, 2 denotes copper and 0 allows a procedural choice. Neighbouring lots with street façades in the same district use different palette entries. The colours are artistic choices.
* Wall records contain an edge index in the outer ring. Where an address is available, the record continues with the red conscription number, blue orientation number and a fraction along the edge. Numbers come from OSM address nodes near a footprint and are matched only on a street of the same name. The exact door bay is estimated. A wall holds at most one pair. Replaced landmarks, covered passages and low walls can hide or omit pairs.
* `fixtures` holds the type and coordinates of 2,686 tagged street objects and crossing points. The game skips some of these where they would obstruct the carriageway, overlap a crossing or fall on an unsuitable surface. Crossing and priority signs are interpretations at the nearby kerb. Tram shelters and poles use track stop positions offset to the pavement. Lamps and bins also have procedural placements.
* `rows` contains 773 samples along mapped tree rows at about eight metre intervals. These complement the 265 individual tree points in the base file. Exact trunk positions in a row, additional trees within parks and the avenue planting are estimates.

The July 2019 snapshot predates later changes to the streets. Façade ornaments, shop types, sign placement, window counts and untagged roof profiles are visual interpretations. No photographs are packaged in the game.
