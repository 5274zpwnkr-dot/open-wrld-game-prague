"""Turn OSM ways into connected street segments with preserved shared node IDs.

Each record is [way ID, Czech name, highway, carriageway width, sidewalk per
side, flags, from node, to node, [[east, south], ...]]. Coordinates in metres.
The width is an estimate unless the mapped width flag is set.
"""
from collections import Counter, defaultdict
from math import hypot
import re

ONEWAY, SETT, BRIDGE, WALK, MAIN, PASSAGE, WIDTH, RESTRICTED = (1 << i for i in range(8))
MAJOR = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary'}
LOCAL = {'unclassified', 'residential', 'living_street', 'service', 'pedestrian'}
STONE = {'sett', 'cobblestone', 'cobblestone:flattened', 'paving_stones'}


def number(value):
    m = re.fullmatch(r'(\d+(?:[.,]\d+)?)\s*m?', value or '')
    return float(m[1].replace(',', '.')) if m else None


def properties(tags, line):
    highway = tags['highway']
    main = highway.removesuffix('_link') in MAJOR
    name = tags.get('name:cs') or tags.get('name', '')
    if not (main or highway in LOCAL):
        return
    if highway == 'service' and (not name and tags.get('service') != 'alley'
                                 or tags.get('service') in ('driveway', 'parking_aisle')):
        return
    if highway == 'pedestrian' and not name:
        return
    if tags.get('access') in ('private', 'no') and highway in ('service', 'pedestrian'):
        return
    # The surface map cannot join multi-level tunnels across the terrain above.
    # Retain short passages under arches or other streets.
    tunnel = tags.get('tunnel', 'no') != 'no'
    if tunnel and tags.get('tunnel') != 'building_passage':
        length = sum(hypot(a[1]-b[1], a[2]-b[2]) for a, b in zip(line, line[1:]))
        if length > 45 or highway.startswith('trunk'):
            return

    oneway = tags.get('oneway') in ('1', 'yes', 'true', '-1') or (
        'oneway' not in tags and (tags.get('junction') == 'roundabout' or highway == 'motorway'))
    bridge = tags.get('bridge', 'no') != 'no'
    walk = highway == 'pedestrian'
    cobble = tags.get('surface') in STONE or walk and 'surface' not in tags
    limited = tags.get('motor_vehicle', tags.get('vehicle', tags.get('access'))) in (
        'no', 'private', 'delivery', 'customers')
    width = number(tags.get('width')) or number(tags.get('width:carriageway'))
    flags = (ONEWAY*oneway | SETT*cobble | BRIDGE*bridge | WALK*walk | MAIN*main
             | PASSAGE*tunnel | WIDTH*bool(width) | RESTRICTED*limited)

    # Use tagged lanes before falling back to class. A two-way single lane is
    # shared by opposing cars. No pavement allowance on a pedestrian street.
    if not width:
        lanes = number(tags.get('lanes'))
        # The motor lane count can omit the two centre tram lanes. The
        # per-lane rail tag describes their actual position in the street.
        rails = tags.get('embedded_rails:lanes', '')
        if 'tram' in rails:
            lanes = max(lanes or 0, len(rails.split('|')))
        if lanes:
            width = max(3.6 if oneway else 4.4, lanes * (3.25 if main else 2.95))
        elif walk:
            width = 5.2
        elif highway in ('service', 'living_street'):
            width = 3.8 if oneway else 4.5
        elif main:
            width = 4.1 if highway.endswith('_link') else 6.5 if oneway else 8.5
        else:
            width = 4.3 if oneway else 6.0
    pavement = 0 if walk or tags.get('sidewalk') in ('no', 'none') else (
        number(tags.get('sidewalk:width')) or (2.1 if main else 1.15))
    return [name, highway, round(width, 2), pavement, flags]


def streets(ways):
    lines, refs = [], Counter()
    for osm, tags, line in ways:
        road = properties(tags, line)
        if not road:
            continue
        if tags.get('oneway') == '-1':
            line = line[::-1]
        lines.append((osm, road, line))
        refs.update(p[0] for p in line)

    # Cut only on a shared OSM reference, never on a geometric overpass.
    edges, neighbours = [], defaultdict(set)
    for osm, road, line in lines:
        pts = []
        a = line[0][0]
        for j, (b, x, z) in enumerate(line):
            p = [round(x, 1), round(z, 1)]
            if not pts or p != pts[-1]:
                pts.append(p)
            if j and (refs[b] > 1 or j == len(line)-1):
                if len(pts) > 1:
                    edges.append([osm, *road, a, b, pts])
                    neighbours[a].add(b)
                    neighbours[b].add(a)
                pts, a = [p], b

    # Disconnected fragments such as isolated courtyards and roads re-entering
    # the crop from outside are not reachable from the central street network.
    start = max(neighbours, key=lambda a: len(neighbours[a]))
    connected = {start}
    todo = [start]
    while todo:
        for b in neighbours[todo.pop()]:
            if b not in connected:
                connected.add(b)
                todo.append(b)
    return [e for e in edges if e[6] in connected]
