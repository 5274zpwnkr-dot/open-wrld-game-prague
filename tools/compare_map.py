"""Draw the runtime graph next to raw OSM features from the same extract."""
import argparse
import gzip
import json
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont
from import_map import read_osm, WIDTH, HEIGHT

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('pbf', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
ways, _, _, areas = read_osm(args.pbf)
game = json.loads(gzip.decompress(Path('data/centre.bin').read_bytes()))
lines = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', '''
import { edges } from './src/roads.js';
console.log(JSON.stringify(edges.map(e=>[e.w, e.main, Array.from(e.x,(x,i)=>[x,e.z[i]])])));
''']))
W, H, K = 880, 660, 3
scale = W * K / (2 * WIDTH)
ink, paper = '#18333f', '#fffdf8'
page = Image.new('RGB',(2*W+72,H+174),paper)
pen = ImageDraw.Draw(page)

def label(x, y, msg, size=17, bold=False):
    pen.text((x,y),msg,font=ImageFont.truetype('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf',size),fill=ink)

def points(coords):
    return [((x+WIDTH)*scale,(z+HEIGHT)*scale) for x,z in coords]

for source in (False,True):
    sheet = Image.new('RGB',(W*K,H*K),'#f4efe5')
    g = ImageDraw.Draw(sheet)
    def poly(rings, color):
        g.polygon(points(rings[0]),color)
        for hole in rings[1:]:
            g.polygon(points(hole),'#f4efe5')
    if source:
        for _,t,p in areas:
            color = None
            if t.get('water')=='river' or t.get('waterway')=='riverbank':
                color = '#66acc3'
            elif t.get('leisure') in ('park','garden') or t.get('landuse') in ('grass','forest','meadow','vineyard','village_green'):
                color = '#aecaa4'
            elif t.get('building'):
                color = '#c9b8a7'
            if color:
                poly([p.exterior.coords,*(h.coords for h in p.interiors)],color)
        paths = [(1 if t['highway'] in ('footway','steps','path','cycleway') else 6,
                  t['highway'] in ('motorway','primary','secondary','trunk','tertiary'),
                  [(x,z) for _,x,z in pts]) for _,t,pts in ways]
    else:
        for key,color in [('parks','#aecaa4'),('water','#66acc3')]:
            for rings in game[key]:
                poly(rings,color)
        for key in game['tiles']:
            for _,rings in json.loads(gzip.decompress(Path('data/blocks',key+'.bin').read_bytes())):
                poly(rings,'#c9b8a7')
        paths = lines
    for width,main,pts in paths:
        g.line(points(pts), '#aa552d' if main else '#39526a' if width>1 else '#a9a092',
               max(1,round(scale*max(width,9 if main else 0))),joint='curve')
    x = 24 + source*(W+24)
    page.paste(sheet.resize((W,H),Image.Resampling.LANCZOS),(x,86))
    label(x,18,'OpenStreetMap  /  source' if source else 'Prague Drive  /  centre',25,True)
    label(x,53,'All mapped ways, including footpaths and steps' if source else 'Playable streets and streamed building outlines')
    label(x+W-47,32,'N ↑',19,True)
    pen.line((x+W-125,H+115,x+W-21,H+115),ink,4)
    label(x+W-100,H+122,'500 m',15)
label(24,H+105,'© OpenStreetMap contributors  ·  1 July 2019  ·  ODbL 1.0',18,True)
label(24,H+133,'Same scale and projection. Road widths are estimated where unrecorded.',16)
label(W+48,H+110,'Main roads in rust  /  local streets in blue  /  parks in green')
page.save(args.output)
