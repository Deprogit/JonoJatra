"""python prepare-roads.py bangladesh.osm.pbf (requires osmium, scipy and Node)."""
import json
import math
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

import osmium
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

root = Path(__file__).resolve().parents[1]
centres = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    "import {centres} from './data/intercity/hubs.js'; console.log(JSON.stringify(centres))"
], cwd=root))
speeds = dict(motorway=85, trunk=70, primary=52, secondary=36, tertiary=24)
speeds.update({k+'_link': 28 for k in list(speeds)})
features = [('highway', k) for k in speeds] + [('route', 'ferry')]
reader = (osmium.FileProcessor(sys.argv[1]).with_locations('flex_mem')
          .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
          .with_filter(osmium.filter.TagFilter(*features)))
ways, coords, counts = [], {}, Counter()
print('Reading highways', flush=True)
for way in reader:
    tags = way.tags
    kind = tags.get('highway')
    if kind not in speeds and tags.get('route') != 'ferry':
        continue
    if tags.get('motor_vehicle', tags.get('vehicle', tags.get('access'))) in ('private', 'no'):
        continue
    if not all(n.location.valid() for n in way.nodes):
        continue
    ids = [n.ref for n in way.nodes]
    if not ids:
        continue
    for n in way.nodes:
        coords[n.ref] = (round((n.lon-88)*910, 2), round((27-n.lat)*1000, 2))
    counts.update(ids)
    counts[ids[0]] += 1
    counts[ids[-1]] += 1
    one = tags.get('oneway', 'yes' if tags.get('junction') == 'roundabout' or kind == 'motorway' else 'no')
    if one == '-1':
        ids.reverse()
    ref = tags.get('ref', '').replace(' ', '') if kind in speeds else 'ferry'
    ways.append((ids, speeds.get(kind, 8), one in ('yes','true','1','-1'), ref))
del reader
print('Building directed graph', len(ways), flush=True)
vertices = {n:i for i,n in enumerate(n for n,c in counts.items() if c>1)}
edges = {}

def connect(a, b, cost, metres, ref, shape):
    if (a,b) not in edges or edges[a,b][0] > cost:
        edges[a,b] = cost, metres, ref, shape

for ids, speed, directed, ref in ways:
    start = 0
    length = 0
    for i in range(1,len(ids)):
        p, q = coords[ids[i-1]], coords[ids[i]]
        length += math.hypot((p[0]-q[0])*math.cos(math.radians(27-p[1]/1000))/.91, p[1]-q[1])*111.195
        if ids[i] not in vertices:
            continue
        a,b = vertices[ids[start]], vertices[ids[i]]
        if a != b:
            shape = [coords[n] for n in ids[start:i+1]]
            cost = length/speed + (250 if ref == 'ferry' else 0)
            connect(a,b,cost,length,ref,shape)
            if not directed:
                connect(b,a,cost,length,ref,shape[::-1])
        start, length = i, 0
del ways, counts
matrix = csr_matrix(([v[0] for v in edges.values()], tuple(zip(*edges))), shape=(len(vertices),)*2)
_, labels = connected_components(matrix, connection='strong')
main = Counter(labels).most_common(1)[0][0]
nodes = [n for n,i in vertices.items() if labels[i]==main]
tree = cKDTree([coords[n] for n in nodes])
targets = {}
for key,(lat,lon) in centres.items():
    offset, i = tree.query([(lon-88)*910,(27-lat)*1000])
    targets[key] = vertices[nodes[i]]
    if offset > 14:
        print('Snap offset km', key, round(offset*.111,2))
print('Routing', len(targets), flush=True)
_, prev = dijkstra(matrix, indices=list(targets.values()), return_predecessors=True)
neighbors = defaultdict(set)
paths = {}
for index,(a,start) in enumerate(targets.items()):
    for b,end in targets.items():
        if a == b:
            continue
        route = [end]
        while end != start:
            parent = int(prev[index,end])
            assert parent >= 0
            neighbors[parent].add(end)
            neighbors[end].add(parent)
            route.append(parent)
            end = parent
        paths[a+'/'+b] = route[::-1]

# Share long sections between pairs and retain all junctions and road bends.
def simplify(points, tolerance=.22):
    if len(points) <= 2:
        return points
    x,y = points[0]
    dx,dy = points[-1][0]-x,points[-1][1]-y
    length = dx*dx+dy*dy or 1
    best = tolerance**2
    split = 0
    for i,(u,v) in enumerate(points[1:-1],1):
        t = max(0,min(1,((u-x)*dx+(v-y)*dy)/length))
        error = (u-x-t*dx)**2+(v-y-t*dy)**2
        if error > best:
            split,best = i,error
    if not split:
        return [points[0],points[-1]]
    return simplify(points[:split+1], tolerance)[:-1]+simplify(points[split:], tolerance)

junctions = set(targets.values()) | {n for n,s in neighbors.items() if len(s)!=2}
for a,b in edges:
    if edges[a,b][2]=='ferry':
        junctions.update((a,b))
details = []
chunks, lookup, trips, lengths, crossings = [], {}, {}, [], []
for key,route in paths.items():
    distance, refs, sections = 0, Counter(), []
    start = 0
    for i,(a,b) in enumerate(zip(route,route[1:]),1):
        _, metres, ref, _ = edges[a,b]
        refs[ref] += metres
        distance += metres
        if b not in junctions:
            continue
        part = tuple(route[start:i+1])
        if part not in lookup:
            shape = []
            for u,v in zip(part,part[1:]):
                shape.extend(edges[u,v][3][bool(shape):])
            lookup[part] = len(chunks)
            lengths.append(round(sum(edges[u,v][1] for u,v in zip(part,part[1:]))))
            if ref == 'ferry':
                crossings.append(len(chunks))
            # Delta encode hundredths of a map unit (~1.1 m) for street-level zoom.
            fine = [round(c*100) for p in simplify(shape, .012) for c in p]
            details.append(fine[:2]+[v-fine[i] for i,v in enumerate(fine[2:])])
            chunks.append([round(c*10) for p in simplify(shape) for c in p])
        sections.append(lookup[part])
        start = i
    highways = [r for r in refs if r=='ferry' or (r.startswith(('N','R')) and r[1:].isdigit() and refs[r]>5000)]
    trips[key] = [round(distance/1000,1), highways, sections]
    if key in ('rajshahi/chattogram','rajshahi/dhaka','dhaka/coxs-bazar','sherpur/bhola'):
        print(key,trips[key][:2])
out = root/'data/intercity/roads.js'
with out.open('w',encoding='utf8') as f:
    f.write('// Generated by scripts/prepare-roads.py from OpenStreetMap contributors (ODbL 1.0).\n')
    for name,data in [('sections',chunks),('journeys',trips),('lengths',lengths),('crossings',crossings)]:
        f.write('export const '+name+'='+json.dumps(data,separators=(',',':'))+';\n')
detail = out.with_name('road-detail.js')
detail.write_text('// © OpenStreetMap contributors, ODbL 1.0. Generated with roads.js.\nexport default '+
                  json.dumps(details,separators=(',',':'))+';\n',encoding='utf8')
print(out.stat().st_size,detail.stat().st_size)
