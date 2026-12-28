"""Rebuild the offline map from a Prague OSM PBF and the NASA N50E014 GeoTIFF.

Run from the repository root. See data/README.md for sources and versions.
Coordinates are local east/south metres with an origin near Charles Bridge.
"""
import argparse
import gzip
import json
from collections import defaultdict
from pathlib import Path

import osmium
import shapely as sh
from shapely.affinity import affine_transform

from streets import number, streets

LON, LAT = 14.410, 50.083
EAST, NORTH = 71572, 111230
WIDTH, HEIGHT = 2112, 1584  # half extents, multiples of 264 m
CROP = sh.box(-WIDTH, -HEIGHT, WIDTH, HEIGHT)
TILE = 264
# The game has its own meshes for the principal buildings and bridge gateways.
SPECIAL = {6735829,6735827,6744265,6735697,6735701,15290710,52853902,15299942,
           13502113,759025604,511542646,782709850,963973136,963973148,6733013,345994150}
GATES = {54248740,965049362,965049364,186959696,964494944,964494946,964494948,
         964494958,964620220,779305898,779305900,920033928,920033930,920033932,
         964620222,964620228,964620230,964620232,964620236}


def project(loc):
    return round((loc.lon - LON) * EAST, 2), round((LAT - loc.lat) * NORTH, 2)


def read_osm(path):
    wkb = osmium.geom.WKBFactory()
    areas, ways, tracks, points = [], [], [], []
    bbox = sh.box(LON-WIDTH/EAST, LAT-HEIGHT/NORTH, LON+WIDTH/EAST, LAT+HEIGHT/NORTH)
    for f in osmium.FileProcessor(str(path)).with_locations().with_areas():
        tags = f.tags
        if f.is_node() and (tags.get('railway') == 'tram_stop' or tags.get('natural') == 'tree'):
            x, z = project(f.location)
            if abs(x) <= WIDTH and abs(z) <= HEIGHT:
                points.append([f.id, dict(tags), [x, z]])
        elif f.is_way() and ('highway' in tags or tags.get('railway') == 'tram') and tags.get('area') != 'yes':
            line = []
            dest = tracks if tags.get('railway') == 'tram' else ways
            for n in f.nodes:
                if n.location.valid():
                    x, z = project(n.location)
                    if abs(x) <= WIDTH and abs(z) <= HEIGHT:
                        line.append([n.ref, x, z])
                        continue
                # Never connect two fragments across a missing node or map edge.
                if len(line) > 1:
                    dest.append([f.id, dict(tags), line])
                line = []
            if len(line) > 1:
                dest.append([f.id, dict(tags), line])
        elif f.is_area() and any(k in tags for k in ('boundary','place','building','natural','waterway','landuse','leisure','highway','man_made','historic')):
            try:
                geom = sh.from_wkb(wkb.create_multipolygon(f))
            except RuntimeError:
                continue  # incomplete OSM multipolygon at the extract boundary
            if geom.intersects(bbox):
                for part in geom.geoms:
                    poly = affine_transform(part, [EAST, 0, 0, -NORTH, -LON*EAST, LAT*NORTH])
                    if poly.intersects(CROP):
                        areas.append((f.id, dict(tags), poly))
    return ways, tracks, points, areas


def parts(geom):
    if geom.is_empty:
        return
    if geom.geom_type == 'Polygon':
        yield geom
    elif hasattr(geom, 'geoms'):
        for g in geom.geoms:
            yield from parts(g)


def outline(ring):
    return [[round(x, 1), round(z, 1)] for x, z in list(ring.coords)[:-1]]


def rings(poly):
    p = sh.orient_polygons(poly, exterior_cw=True)
    return [outline(p.exterior), *(outline(h) for h in p.interiors)]


def compact(data):
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
    return gzip.compress(raw, compresslevel=9, mtime=0)


def layers(areas):
    water, parks, districts, plazas, squares, houses = [], [], [], [], [], []
    for ident, t, geom in areas:
        name = t.get('name:cs') or t.get('name')
        for p in parts(sh.set_precision(sh.make_valid(geom), 0.1).intersection(CROP)):
            if t.get('water') == 'river' or t.get('waterway') == 'riverbank':
                water.append(p)
            if t.get('leisure') in ('park','garden') or t.get('landuse') in ('village_green','grass','forest','meadow','vineyard'):
                parks.append(p)
            if name and t.get('admin_level') == '10':
                districts.append([name, outline(p.simplify(1).exterior)])
            if name and t.get('place') == 'square':
                squares.append([name, outline(p.simplify(0.3).exterior)])
            if t.get('highway') == 'pedestrian' and p.area > 80:
                plazas.append(rings(p.simplify(0.25)))
            if t.get('building') in (None,'no','roof','construction') or ident in GATES or p.area < 6:
                continue
            if (number(t.get('min_height')) or 0) > 2:
                continue
            houses.append((ident, t, p))
    def merge(items):
        return [p.simplify(0.3) for p in parts(sh.union_all(items)) if p.area > 12]
    return merge(water), merge(parks), districts, plazas, squares, houses


def blocks(houses, target):
    # The lightweight skyline is present from startup. Stream precise footprints
    # and courtyard rings in local sections. Both use the same height and tint.
    skyline, tiles = [], defaultdict(list)
    for ident, tags, p in houses:
        centre = p.representative_point()
        x, z = round(centre.x, 1), round(centre.y, 1)
        level = number(tags.get('building:levels')) or 0
        height = number(tags.get('height')) or 0
        flat = tags.get('roof:shape') == 'flat' or tags.get('building') in ('garage','garages','shed')
        roof = number(tags.get('roof:height')) or 0
        style = (1 if flat else 0) | (2 if ident in SPECIAL else 0)
        if p.area < 35 and not height and not level:
            style |= 4
        key = f'{int((x+WIDTH)//TILE)}-{int((z+HEIGHT)//TILE)}'
        i = len(skyline)
        # Keep OSM IDs (osmium convention: twice way ID, twice relation ID plus 1).
        skyline.append([ident,x,z,level,height,roof,style,outline(p.simplify(1.0).exterior)])
        tiles[key].append([i, rings(p.simplify(0.18))])
    (target/'blocks').mkdir(exist_ok=True)
    for key, items in tiles.items():
        (target/'blocks'/f'{key}.bin').write_bytes(compact(items))
    return skyline, sorted(tiles)


def bridges(areas):
    # Source deck outlines include both carriageways on divided bridges.
    # Sample cross sections for the arch centre and parapet spacing.
    names = {238032334: 'Karlův most', 284740494: 'Jiráskův most',
             284741034: 'Štefánikův most', 333647124: 'Mánesův most',
             333647126: 'Čechův most', 489963294: 'most Legií',
             6593265: 'Hlávkův most', 952035180: 'Palackého most'}
    for ident, tags, poly in areas:
        if ident not in names or tags.get('man_made') != 'bridge':
            continue
        for p in parts(sh.make_valid(poly).intersection(CROP)):
            if p.area < 300:
                continue
            box = list(p.minimum_rotated_rectangle.exterior.coords)
            a, b = max(zip(box,box[1:]),key=lambda pair: sh.LineString(pair).length)
            length = sh.LineString([a,b]).length
            dx, dz = (b[0]-a[0])/length, (b[1]-a[1])/length
            if (dx if abs(dx)>abs(dz) else dz) < 0:
                dx, dz = -dx, -dz
            c = p.minimum_rotated_rectangle.centroid
            width, axis = [], []
            steps = round(length/4)
            for i in range(steps+1):
                d = (length-2)*(i/steps-.5)
                x, z = c.x+d*dx, c.y+d*dz
                cut = sh.LineString([(x-60*dz,z+60*dx),(x+60*dz,z-60*dx)]).intersection(p)
                if cut.length < 6:
                    continue
                axis.append([round(cut.centroid.x,1),round(cut.centroid.y,1)])
                width.append(cut.length)
            if len(axis) > 2:
                yield [names[ident],round(sorted(width)[len(width)//2],1),axis,rings(p)]


def convert(tif, target, ways, tracks, points, areas):
    from terrain import terrain
    target.mkdir(parents=True, exist_ok=True)
    water, parks, districts, plazas, squares, houses = layers(areas)
    skyline, tiles = blocks(houses, target)
    data = dict(origin=[LON,LAT], scale=[EAST,NORTH], bounds=[WIDTH,HEIGHT], tile=TILE,
                roads=streets(ways), bridges=list(bridges(areas)), water=list(map(rings,water)), parks=list(map(rings,parks)),
                plazas=plazas, districts=districts, squares=squares,
                tracks=[[n[1:] for n in nodes] for _, _, nodes in tracks],
                stops=[[*pt,t.get('name','')] for _,t,pt in points if t.get('railway')=='tram_stop'],
                trees=[pt for _,t,pt in points if t.get('natural')=='tree'],
                skyline=skyline, tiles=tiles, land=terrain(tif,water,parks,ways))
    assert data['roads'] and water and skyline and districts
    (target/'centre.bin').write_bytes(compact(data))
    print({k:len(v) for k,v in data.items() if isinstance(v,list)})


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('pbf', type=Path)
    args.add_argument('tif', type=Path)
    args.add_argument('--out', type=Path, default=Path('data'))
    opts = args.parse_args()
    convert(opts.tif, opts.out, *read_osm(opts.pbf))
