"""Prepara la cuadrícula INEI/MEF y un índice local de nombres de OpenStreetMap.

Uso: python scripts/generar-datos-zonas.py distritos.geojson peru.osm.pbf
Requiere osmium para generar el índice. Ver ZONAS.md.
"""
import argparse
from collections import defaultdict
import json
import math
from pathlib import Path
import re
import unicodedata

import osmium

ROOT = Path(__file__).resolve().parents[1]
KINDS = {'hospital','clinic','school','marketplace','townhall','police','bus_station'}
PLACES = {'city','town','village','hamlet','suburb','neighbourhood','locality'}


def ring_contains(lon, lat, ring):
    inside = False
    for (x0,y0), (x1,y1) in zip(ring, ring[1:]):
        if (y0 > lat) != (y1 > lat) and lon < x0 + (lat - y0)*(x1 - x0)/(y1 - y0):
            inside = not inside
    return inside


def district_shapes(path):
    features = json.loads(path.read_text(encoding='utf-8'))['features']
    names = {}
    shapes = {}
    for feature in sorted(features, key=lambda item:item['properties']['UBIGEO']):
        props = feature['properties']
        code = props['UBIGEO']
        if code not in {str(index) for index in range(200601,200609)}:
            continue
        names[code] = props['NOMBDIST'].title()
        geom = feature['geometry']
        polygons = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
        rings = [ring for polygon in polygons for ring in polygon]
        coords = [point[:2] for ring in rings for point in ring]
        west,south = (min(axis) for axis in zip(*coords))
        east,north = (max(axis) for axis in zip(*coords))
        shapes[code] = ((west,south,east,north),polygons)
    if len(shapes) != 8:
        raise ValueError('El GeoJSON debe contener los ocho distritos de Sullana')
    return names,shapes


def locate(shapes, lon, lat):
    for code, ((west,south,east,north), polygons) in shapes.items():
        if west <= lon <= east and south <= lat <= north:
            if any(ring_contains(lon,lat,polygon[0]) and
                   not any(ring_contains(lon,lat,hole) for hole in polygon[1:])
                   for polygon in polygons):
                return code
    return ''


def ranges(shapes, west, south, east, north):
    rows = []
    for lat in range(math.floor(south*100),math.ceil(north*100)):
        for lon in range(math.floor(west*100),math.ceil(east*100)):
            district = locate(shapes,(lon + .5)/100,(lat + .5)/100)
            if not district:
                continue
            if rows and rows[-1][0] == lat and rows[-1][2] + 1 == lon and rows[-1][3] == district:
                rows[-1][2] = lon
            else:
                rows.append([lat,lon,lon,district])
    return rows


def normalize(value):
    letters = ''.join(c for c in unicodedata.normalize('NFD',value.lower()) if not unicodedata.combining(c))
    return ' '.join(re.findall(r'[a-z0-9]+',letters))


def places(path, shapes, bounds):
    points = {}
    items = {}
    west,south,east,north = bounds

    def record(name, kind, point):
        lon,lat = point
        district = locate(shapes,lon,lat)
        if district and name and normalize(name):
            key = (normalize(name),district,kind,math.floor(lat*150),math.floor(lon*150))
            items.setdefault(key,[name,round(lat,5),round(lon,5),district,kind])

    def description(tags):
        if tags.get('name') and tags.get('place') in PLACES:
            return tags['name'],'localidad'
        if tags.get('name') and (tags.get('amenity') in KINDS or tags.get('leisure') == 'park'):
            return tags['name'],'lugar'
        if tags.get('addr:street') and tags.get('addr:housenumber'):
            return f"{tags['addr:street']} {tags['addr:housenumber']}",'dirección'
        return '', ''

    class Nodes(osmium.SimpleHandler):
        def node(self, node):
            lon,lat = node.location.lon,node.location.lat
            if west <= lon <= east and south <= lat <= north:
                points[node.id] = (lon,lat)
                name,kind = description(node.tags)
                if name:
                    record(name,kind,(lon,lat))

    class Ways(osmium.SimpleHandler):
        def way(self, way):
            if way.tags.get('name') and way.tags.get('highway'):
                name,kind = way.tags['name'],'vía'
            else:
                name,kind = description(way.tags)
            if not name:
                return
            nodes = [points[node.ref] for node in way.nodes if node.ref in points]
            if nodes:
                record(name,kind,nodes[len(nodes)//2])

    Nodes().apply_file(path)
    Ways().apply_file(path)
    return sorted(items.values(), key=lambda entry:(normalize(entry[0]),entry[3],entry[1],entry[2]))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('distritos',type=Path)
    parser.add_argument('osm',type=Path)
    args = parser.parse_args()
    names,shapes = district_shapes(args.distritos)
    west,south = (min(axis) for axis in zip(*(bbox[:2] for bbox,_ in shapes.values())))
    east,north = (max(axis) for axis in zip(*(bbox[2:] for bbox,_ in shapes.values())))
    bounds = west,south,east,north
    rows = ranges(shapes,*bounds)
    meta = json.dumps({'nombres':names,'filas':rows},ensure_ascii=False,separators=(',',':'))
    (ROOT/'zonas-datos.js').write_text(
        "'use strict';\n// Cuadrícula referencial obtenida a partir de límites INEI publicados por MEF. Ver ZONAS.md.\n"
        f"window.ALERTA_CHIRA_ZONAS_DATOS = {meta};\n", encoding='utf-8')
    sql_file = ROOT/'supabase/05-zonas-comunitarias.sql'
    sql = sql_file.read_text(encoding='utf-8')
    rows_sql = ',\n'.join(f"  ({lat},{first},{last},'{code}')" for lat,first,last,code in rows)
    seed = ("-- INICIO CUADRICULA\n"
            "insert into public.zonas_celdas(fila,columna,ubigeo)\n"
            "select tramo.fila, col, tramo.ubigeo from (values\n"
            f"{rows_sql}\n"
            ") as tramo(fila,primera,ultima,ubigeo)\n"
            "cross join lateral generate_series(tramo.primera,tramo.ultima) as col\n"
            "on conflict (fila,columna) do update set ubigeo=excluded.ubigeo\n"
            "where public.zonas_celdas.ubigeo is distinct from excluded.ubigeo;\n"
            "-- FIN CUADRICULA")
    if '-- CUADRICULA' in sql:
        sql = sql.replace('-- CUADRICULA',seed)
    else:
        sql = re.sub(r'-- INICIO CUADRICULA.*?-- FIN CUADRICULA',lambda _:seed,sql,flags=re.S)
    sql_file.write_text(sql,encoding='utf-8')
    print(f'{sum(last-first+1 for _,first,last,_ in rows)} celdas en {len(rows)} tramos',flush=True)

    entries = places(args.osm,shapes,bounds)
    directory = ROOT/'assets/zonas'
    directory.mkdir(parents=True,exist_ok=True)
    (directory/'lugares-sullana.json').write_text(
        json.dumps(entries,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(f'{len(entries)} nombres del mapa de OpenStreetMap',flush=True)


if __name__ == '__main__':
    main()
