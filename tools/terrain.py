"""Bake the ground in metres once, never ask a terrain service while driving.

Input is NASA JPL SRTM Global 1 arc second, tile N50E014, public domain
https://doi.org/10.5067/MEaSUREs/SRTM/SRTMGL1.003
GeoTIFF archive https://raw.githubusercontent.com/fafa1899/SRTM/ca55382f76ab4c7d183ff2db05d7e6ee8805837e/SRTM-GL1/Eurasia/N50E014.tif
SHA256 274944365c3eeb76c51759e5acf7b692b3d52bd8f18062e69761681d1c371583

SRTM measures radar returns from roofs and trees as well as ground. Filter
the high outliers and estimate the ground under streets. The game uses one
water plane for the Vltava. Quay, island and bridge levels near the water are
design estimates, not surveying data. Coordinates and all distances are metres.
"""

import numpy as np
from PIL import Image
from scipy import ndimage as nd
import shapely as sh
from scipy.spatial import cKDTree

X, Z, STEP, FAR = 2112, 1584, 12, 132
BOUNDS = sh.box(-X, -Z, X, Z)


def _heights(path, wet, ways, x, z):
    with Image.open(path) as tile:
        if tile.size != (3601, 3601):
            raise ValueError('Expected N50E014 with one arc-second sampling')
        # Crop with a generous margin for the distant hills.
        source = np.asarray(tile.crop((1100, 3000, 1861, 3601)), dtype=float)
    if source.min() < -100:
        raise ValueError('SRTM voids in Prague DEM')
    # One arc second here spans 19.9 m east-west and 30.9 m north-south.
    def sample(x, z):
        i = (51 - 50.083 + z / 111230) * 3600 - 3000
        j = (.410 + x / 71572) * 3600 - 1100
        return nd.map_coordinates(source, [i, j], order=1, mode='nearest')

    inside = sh.contains_xy(wet, x, z)
    distance = nd.distance_transform_edt(inside) * STEP
    datum = round(np.median(sample(x[distance > 72], z[distance > 72])))
    source -= datum
    # Damp single radar spikes. Cap the correction on slopes to preserve relief.
    low = nd.percentile_filter(source, 25, size=(3, 5))
    source -= np.clip(source - low, 0, 8)
    # Urban returns include entire blocks of roofs. Use the local lower
    # envelope, preserving sustained hills and tapering sharp bank gradients.
    local = nd.percentile_filter(source, 15, size=(5, 7))
    source -= np.clip(source - local, 0, 6)
    h = sample(x, z)
    shore = nd.distance_transform_edt(~inside) * STEP
    # Ignore the noisy water returns and taper land grades to quay level.
    h = 6 + (h - 6) * np.clip((shore-20) / 140, 0, 1)
    h = nd.gaussian_filter(np.maximum(3.5, h), 54 / STEP)
    land = sh.get_parts(BOUNDS.difference(wet))
    for island in land:
        if island.area > 200 and not island.intersects(BOUNDS.boundary):
            h[sh.contains_xy(island, x, z)] = 2.8
    # In the open river the height field supplies continuous bridge deck
    # levels. The mesh itself is cut away below, including around islands.
    h[inside] = 6 + np.minimum(distance[inside] / 25, 4)
    roads = np.zeros_like(inside)
    bridges = np.zeros_like(inside)
    centrelines = []
    for _, tags, points in ways:
        if tags.get('highway') in ('steps', 'path', 'cycleway', 'footway', 'track'):
            continue
        coords = np.array([p[1:] for p in points])
        if len(coords) < 2:
            continue
        line = sh.segmentize(sh.LineString(coords), STEP * .45)
        u, v = np.asarray(line.coords).T
        if tags.get('highway') not in ('service','pedestrian') and not tags.get('tunnel'):
            centrelines.append(np.asarray(sh.segmentize(line, 1.5).coords))
        a = np.rint((u + X) / STEP).astype(int).clip(0, x.shape[1] - 1)
        b = np.rint((v + Z) / STEP).astype(int).clip(0, z.shape[0] - 1)
        roads[b, a] = True
        if tags.get('bridge') not in ('no', None):
            bridges[b, a] = True
    mask = bridges & (shore <= 24)
    if mask.any():
        weight = np.clip((84 - nd.distance_transform_edt(~mask) * STEP) / 58, 0, 1)
        h += weight * (8 + np.minimum(distance / 42, 2.5) - h)
    h = nd.gaussian_filter(h, 23 / STEP)
    # Smooth excessive gradients where the radar grid straddles a steep bank.
    for _ in range(5):
        h = np.minimum(h, nd.minimum_filter(h, size=3) + STEP * .25)
    h = nd.gaussian_filter(h, .85)
    # Radar relief is too coarse to resolve a level road cut across a hill.
    # Extend centreline samples across the carriageway, blending back into
    # the slope outside it. Use a short filter to soften junctions.
    centres = np.concatenate(centrelines)
    dist, idx = cKDTree(centres).query(np.stack([x,z],axis=-1))
    u, v = centres[idx].transpose(2,0,1)
    target = nd.map_coordinates(h, [(v+Z)/STEP,(u+X)/STEP],order=1,mode='nearest')
    h += (target-h)*np.clip((23-dist)/10,0,.94)
    h = nd.gaussian_filter(h,.42)

    xf, zf = np.meshgrid(np.arange(-42, 43) * FAR, np.arange(-38, 39) * FAR)
    distant = nd.gaussian_filter(sample(xf, zf), .62)
    return datum, h, distant, nd.maximum_filter(roads, size=3)


def _cut(wet, green, x, z):
    """Only store triangles where the OSM shoreline cuts a grid cell."""
    left, top = x[:-1, :-1], z[:-1, :-1]
    terrain = sh.contains_xy(green, left + STEP/2, top + STEP/2).astype(np.uint8)
    terrain[sh.contains_xy(wet, left + STEP/2, top + STEP/2)] = 2
    coast = wet.boundary
    near = sh.intersects(sh.box(left, top, left + STEP, top + STEP), coast)
    terrain[near] = 2
    clipped = []
    for a, b in zip(left[near], top[near]):
        # Match the NW-SW-NE / NE-SW-SE split used by ground(x,z).
        nw, sw, ne, se = (a, b), (a, b+STEP), (a+STEP, b), (a+STEP, b+STEP)
        for corners in ((nw, sw, ne), (ne, sw, se)):
            patch = sh.Polygon(corners).difference(wet)
            for tri in sh.constrained_delaunay_triangles(patch).geoms:
                coords = np.asarray(tri.exterior.coords)[:3]
                cx, cz = coords.mean(axis=0)
                clipped.append([int(sh.contains_xy(green, cx, cz)), *np.rint(coords.ravel() * 10).astype(int).tolist()])
    return terrain, clipped


def terrain(tif_path, water, parks, ways):
    """Return a JSON-ready heightfield. Numeric samples are in centimetres."""
    wet = sh.union_all(water).intersection(BOUNDS)
    green = sh.union_all(parks).intersection(BOUNDS)
    if wet.is_empty:
        raise ValueError('Missing Vltava polygons')
    sh.prepare(wet)
    sh.prepare(green)
    x, z = np.meshgrid(np.arange(-X, X + 1, STEP), np.arange(-Z, Z + 1, STEP))
    datum, h, distant, road = _heights(tif_path, wet, ways, x, z)
    cover, coast = _cut(wet, green, x, z)
    # Strings compress well and avoid one JS array element for each flag.
    def flags(a):
        return (a.astype(np.uint8) + ord('0')).tobytes().decode('ascii')

    return dict(x=X, z=Z, step=STEP, datum=datum, heights=np.rint(h.ravel() * 100).astype(int).tolist(),
                cover=flags(cover), road=flags(road), coast=coast, farStep=FAR, farWidth=distant.shape[1],
                far=np.rint(distant.ravel() * 100).astype(int).tolist())
