"""Build offline local paths with the same PBF and dependencies as prepare-roads.py."""
import json
import math
import subprocess
import sys
from pathlib import Path
from collections import Counter, defaultdict

import osmium
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

root = Path(__file__).resolve().parents[1]
cities = json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {cities} from './data/cities/local.js';
import {stations} from './assets/js/journey.js';
import fs from 'node:fs';
const towns = {};
for(const [id,c] of Object.entries(cities)){
  if(c.stops)towns[id]=Object.fromEntries(c.stops.map(s=>[s.key,[s.lat,s.lon]]));
}
towns.metro=Object.fromEntries(stations.map(s=>['m'+s.id,[s.lat,s.lon]]));
towns.dhaka={...towns.metro};
for(const [k,v] of Object.entries(JSON.parse(fs.readFileSync('data/bus-network.json')).stops))
  towns.dhaka[k]=v.slice(2,4);
console.log(JSON.stringify(towns));
"""], cwd=root))
bounds = {}
for key,places in cities.items():
    ys,xs = zip(*places.values())
    bounds[key]=(min(ys)-.04,max(ys)+.04,min(xs)-.04,max(xs)+.04)

speeds = dict(motorway=60,trunk=45,primary=40,secondary=33,tertiary=25)
speeds.update({k+'_link':22 for k in list(speeds)})
speeds.update(residential=16,unclassified=17,living_street=10,service=8)
foot = {'footway','pedestrian','steps','path'}
features = [('highway', k) for k in sorted(set(speeds)|foot)] + [('railway','subway'),('railway','light_rail')]
reader = (osmium.FileProcessor(sys.argv[1]).with_locations('flex_mem')
          .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
          .with_filter(osmium.filter.TagFilter(*features)))
ways = defaultdict(list)
print('Reading local ways')
for way in reader:
    if not way.nodes or not way.nodes[0].location.valid():
        continue
    y,x = way.nodes[0].lat,way.nodes[0].lon
    tags = way.tags
    rail = tags.get('railway') in ('subway','light_rail')
    town = next((k for k,(s,n,w,e) in bounds.items() if s<y<n and w<x<e and (k=='metro')==rail),None)
    if not town:
        continue
    kind = tags.get('highway')
    pts = [(n.ref,n.lat,n.lon) for n in way.nodes if n.location.valid()]
    if not rail and kind not in ('motorway','motorway_link') and tags.get('foot',tags.get('access')) not in ('private','no'):
        ways[town+'Walk'].append((pts,1,False))
    if not rail and (kind not in speeds or tags.get('motor_vehicle',tags.get('vehicle',tags.get('access'))) in ('private','no')):
        continue
    one = tags.get('oneway','yes' if tags.get('junction')=='roundabout' or kind=='motorway' else 'no')
    ways[town].append((pts[::-1] if one=='-1' else pts, speeds.get(kind,40),not rail and one in ('yes','true','1','-1')))
del reader

def build(town,lines):
    ids,edges,coords = {},{},[]
    for pts,speed,one in lines:
        last=None
        for ref,y,x in pts:
            if ref not in ids:
                ids[ref]=len(coords)
                coords.append((y,x))
            i=ids[ref]
            if last is not None:
                a,b=coords[last]
                cost=math.hypot(y-a,(x-b)*.91)/speed
                edges[last,i]=min(cost,edges.get((last,i),math.inf))
                if not one:
                    edges[i,last]=min(cost,edges.get((i,last),math.inf))
            last=i
    if not edges:
        raise ValueError(town)
    graph=csr_matrix((list(edges.values()),tuple(zip(*edges))),shape=(len(coords),)*2)
    _,labels=connected_components(graph,connection='strong')
    main=Counter(labels).most_common(1)[0][0]
    nodes=[i for i,l in enumerate(labels) if l==main]
    tree=cKDTree([coords[i] for i in nodes])
    stops={}
    walking=town.endswith('Walk')
    for key,p in cities[town.removesuffix('Walk')].items():
        offset,index=tree.query(p)
        if offset>.004:
            print('Check snap',town,key,round(offset*111000))
        if offset<.008:
            stops[key]=nodes[index]
    if town=='metro':
        # Snap every station to one continuous alignment. Independent nearest
        # tracks can otherwise detour to a distant crossover between platforms.
        start,end=stops['m0'],stops['m15']
        _,prev=dijkstra(graph,indices=start,return_predecessors=True)
        alignment=[end]
        while alignment[-1]!=start:
            alignment.append(int(prev[alignment[-1]]))
        alignment.reverse()
        rail=cKDTree([coords[v] for v in alignment])
        indexes=[rail.query(point)[1] for point in cities[town].values()]
        # Exclude turnback/depot tracks beyond the passenger platforms.
        indexes[0]=max(rail.query_ball_point(cities[town]['m0'],.0005))
        indexes[-1]=min(rail.query_ball_point(cities[town]['m15'],.0005))
        assert all(i<j for i,j in zip(indexes,indexes[1:]))
        stops={key:alignment[i] for key,i in zip(stops,indexes)}
        # Restrict both directions to this alignment.
        links=list(zip(alignment,alignment[1:]))
        graph=csr_matrix(([1]*len(links),tuple(zip(*links))),shape=graph.shape)
        graph=graph+graph.T
    paths={}
    neighbors=defaultdict(set)
    for key,start in stops.items():
        dist,prev=dijkstra(graph,indices=start,return_predecessors=True,limit=.033 if walking else math.inf)
        for dest,end in stops.items():
            if end==start or not math.isfinite(dist[end]):
                continue
            route=[end]
            while end!=start:
                parent=int(prev[end])
                assert parent>=0
                neighbors[parent].add(end)
                neighbors[end].add(parent)
                route.append(parent)
                end=parent
            paths[key+'|'+dest]=route[::-1]
    junctions=set(stops.values())|{v for v,adj in neighbors.items() if len(adj)!=2}
    chunks,lookup=[],{}
    for key,path in paths.items():
        sections=[]
        start=0
        for i,node in enumerate(path[1:],1):
            if node not in junctions:
                continue
            segment=tuple(path[start:i+1])
            if segment not in lookup:
                lookup[segment]=len(chunks)
                chunks.append([[round(c,6) for c in coords[v]] for v in segment])
            sections.append(lookup[segment])
            start=i
        paths[key]=sections
    print(town,len(paths),len(chunks))
    return [chunks,paths]

result={town:build(town,ways.pop(town)) for town in list(ways)}
out=root/'data/cities/streets.js'
out.write_text('// © OpenStreetMap contributors, ODbL 1.0. Generated by scripts/prepare-local.py\nexport default '+
               json.dumps(result,separators=(',',':'))+';\n',encoding='utf8')
print(out.stat().st_size)
