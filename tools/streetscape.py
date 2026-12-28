"""Generate architectural details from the same extract as centre.bin."""
import gzip
import json
import math
from pathlib import Path
import re
import sys

import osmium
import shapely as sh

from import_map import WIDTH, HEIGHT, compact, project

DATA = Path('data')
ROOFS = ['', 'gabled', 'hipped', 'pyramidal', 'skillion', 'mansard', 'dome', 'onion', 'round']
DISTRICTS = {'Staré Město': 1, 'Josefov': 2, 'Nové Město': 3, 'Malá Strana': 4, 'Hradčany': 5}


def survey(path):
    addresses, fixtures, roofs, rows = [], [], {}, []
    kinds = {'street_lamp': 'lamp', 'give_way': 'yield', 'stop': 'stop', 'crossing': 'cross'}
    for item in osmium.FileProcessor(str(path)).with_locations():
        t = item.tags
        if not t:
            continue
        if item.is_node():
            x, z = project(item.location)
            if abs(x) > WIDTH or abs(z) > HEIGHT:
                continue
            p = [round(x, 1), round(z, 1)]
            kind = kinds.get(t.get('highway'))
            if t.get('amenity') in ('bench', 'waste_basket'):
                kind = 'bin' if t.get('amenity') == 'waste_basket' else 'seat'
            if t.get('barrier') == 'bollard':
                kind = 'post'
            if kind and t.get('crossing') != 'unmarked':
                fixtures.append([kind, *p])
            red, blue = t.get('addr:conscriptionnumber', ''), t.get('addr:streetnumber', '')
            if red.isdigit() and re.fullmatch(r'[0-9]{1,4}[a-z]?', blue.lower()):
                addresses.append((sh.Point(p), t.get('addr:street'), red, blue.lower()))
        elif item.is_way() and t.get('natural') == 'tree_row':
            points = [project(n.location) for n in item.nodes if n.location.valid()]
            if len(points) < 2:
                continue
            line = sh.LineString(points)
            for i in range(0, int(line.length)+1, 8):
                pt = line.interpolate(i)
                if abs(pt.x) < WIDTH and abs(pt.y) < HEIGHT:
                    rows.append([round(pt.x, 1), round(pt.y, 1)])
        elif item.is_way() or item.is_relation():
            shape = t.get('roof:shape', '')
            colour = t.get('roof:colour', '')
            if shape or colour:
                material = 2 if colour == 'copper' else int('gray' in colour or 'grey' in colour)
                roofs[2*item.id + int(item.is_relation())] = [
                    ROOFS.index(shape) if shape in ROOFS else 0, material]
    return addresses, fixtures, roofs, rows


def convert(path):
    city = json.load(gzip.open(DATA/'centre.bin'))
    addresses, fixtures, roofs, rows = survey(path)
    roads = sh.STRtree([sh.LineString(r[-1]) for r in city['roads']])
    districts = [(k, sh.Polygon(p)) for name, p in city['districts'] if (k := DISTRICTS.get(name))]
    rings = dict(row for key in city['tiles'] for row in json.load(gzip.open(DATA/'blocks'/f'{key}.bin')))
    footprints = [sh.Polygon(rings[i][0], rings[i][1:]) for i in range(len(rings))]
    tree = sh.STRtree(footprints)
    info = []
    # Reject party walls, face the road, and remember the street each wall sees.
    # Work against the exact streamed rings, including their vertex ordering.
    candidates = []
    for i, (ident, x, z, *_) in enumerate(city['skyline']):
        district = next((k for k, p in districts if p.contains(sh.Point(x, z))), 0)
        walls, elements = {}, []
        ring = rings[i][0]
        for j, (a, c) in enumerate(ring):
            u, v = ring[(j+1) % len(ring)]
            length = math.hypot(u-a, v-c)
            if length < 2.45:
                continue
            nx, nz = (c-v)/length, (u-a)/length
            mx, mz = (a+u)/2, (c+v)/2
            outside = sh.Point(mx+nx*1.1, mz+nz*1.1)
            if tree.query(outside, predicate='within').size:
                continue
            r = roads.nearest(outside)
            line = roads.geometries[r]
            foot = line.interpolate(line.project(outside))
            d = math.hypot(foot.x-mx, foot.y-mz)
            if d > 24 or (foot.x-mx)*nx+(foot.y-mz)*nz < .38*d:
                continue
            name = city['roads'][r][1]
            walls[j] = [j]
            elements.append((name, sh.LineString([(a,c),(u,v)]), walls[j]))
        shape, material = roofs.get(ident, (0,0))
        info.append([district, shape, material, list(walls.values())])
        candidates.append(elements)

    # A red/blue pair belongs to just one entrance. Skip ambiguous addresses
    # instead of inventing numbers or putting them on a different street.
    used = {}
    for pt, street, red, blue in addresses:
        if not street:
            continue
        options = []
        for i in tree.query(pt, predicate='dwithin', distance=1.5):
            for name, wall, record in candidates[i]:
                if name == street and wall.length >= 3.2:
                    options.append((wall.distance(pt), wall, record))
        if not options:
            continue
        d, wall, record = min(options, key=lambda a: a[0])
        if d > 18 or d >= used.get(id(record), math.inf):
            continue
        used[id(record)] = d
        record[1:] = [red, blue, round(wall.project(pt, normalized=True), 2)]
    # Give touching street-facing houses different plaster colours, across
    # tile boundaries too. Colour the busiest junctions first. All palettes
    # have at least six entries. Keep a check here when changing the crop.
    neighbours = []
    for i, poly in enumerate(footprints):
        near = tree.query(poly, predicate='dwithin', distance=.6) if info[i][3] else []
        neighbours.append([int(j) for j in near if j != i and info[j][3] and info[j][0] == info[i][0]])
    colours = [-1]*len(info)
    for i in sorted(range(len(info)), key=lambda a: -len(neighbours[a])):
        omit = {colours[j] for j in neighbours[i]}
        start = (city['skyline'][i][0]*2654435761 >> 14) % 6
        colours[i] = next((start+k) % 6 for k in range(6) if (start+k) % 6 not in omit)
        info[i].append(colours[i])
    assert all(colours[i] != colours[j] for i, ns in enumerate(neighbours) for j in ns)
    out = DATA/'streetscape.bin'
    out.write_bytes(compact(dict(houses=info, fixtures=fixtures, rows=rows)))
    print(out.stat().st_size, 'bytes,', len(used), 'plates,', len(fixtures), 'fixtures,', len(rows), 'row trees')


if __name__ == '__main__':
    convert(sys.argv[1])
