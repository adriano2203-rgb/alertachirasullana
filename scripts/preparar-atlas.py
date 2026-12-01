"""Recorta extractos WGS84 documentados a los límites de la provincia antes de publicarlos."""
import argparse
import json
from pathlib import Path
from shapely import make_valid, union_all
from shapely.geometry import Polygon, shape, mapping

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets/territorio'
DISTRICTS = json.loads((ASSETS/'sullana.json').read_text())['districts']
POLYGONS = {p['code']: make_valid(Polygon(p['rings'][0],p['rings'][1:])) for p in DISTRICTS}
PROVINCE = union_all(list(POLYGONS.values()))


def geometries(value, dimension):
    if value.is_empty:
        return []
    if value.geom_type in ('Polygon','LineString'):
        valid = value.geom_type == ('Polygon' if dimension == 2 else 'LineString')
        return [value] if valid else []
    if hasattr(value,'geoms'):
        return [part for child in value.geoms for part in geometries(child,dimension)]
    return []


def clip(feature, dimension):
    raw = make_valid(shape(feature['geometry'])).intersection(PROVINCE)
    pieces = geometries(raw,dimension)
    if not pieces:
        return None
    codes = [code for code,area in POLYGONS.items() if any(
        (area.intersection(piece).area if dimension == 2 else area.intersection(piece).length) > 0
        for piece in pieces)]
    if not codes:
        return None
    pieces = [piece.simplify(.00012,preserve_topology=True) for piece in pieces]
    geometry = mapping(union_all(pieces))
    def round_points(part):
        if isinstance(part,(tuple,list)):
            return [round_points(child) for child in part]
        return round(part,5)
    return codes,{'type':geometry['type'],'coordinates':round_points(geometry['coordinates'])}


def read(path):
    dataset = json.loads(Path(path).read_text())
    assert dataset.get('type')=='FeatureCollection' and isinstance(dataset['features'],list)
    return dataset['features']


def publish(file, records):
    (ASSETS/file).write_text(json.dumps({'version':1,'records':records},
        ensure_ascii=False,separators=(',',':'))+'\n')


def waters(lines,bodies,date):
    records=[]
    for file,dimension in ((lines,1),(bodies,2)):
        for f in read(file):
            props=f['properties']
            name=props.get('name')
            tag=props.get('waterway')
            if dimension==1:
                category={'river':'rio','canal':'canal','stream':'quebrada','drain':'dren'}.get(tag)
                if category is None or (not name and tag in ('stream','drain')):
                    continue
                title = name or {'river':'Tramo de río','canal':'Canal sin nombre publicado'}[tag]
            else:
                category='cuerpo'
                public = shape(f['geometry'])
                if not name and public.area < .00006:
                    continue
                title = name or 'Cuerpo de agua sin nombre publicado'
            result=clip(f,dimension)
            if result:
                codes,geometry=result
                records.append(dict(name=title,category=category,districts=codes,geometry=geometry,date=date))
    return records


def weather(path):
    records=[]
    for f in read(path):
        p=f['properties']
        result=clip(f,2)
        if result:
            codes,geometry=result
            records.append(dict(name='Lluvias a corto plazo · '+p['nivel'],category='lluvias',districts=codes,
                geometry=geometry,date=p['fecha'][:10],description=p['descripcio'],
                recommendation=p['recomendac']))
    return records


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--rios')
    parser.add_argument('--cuerpos')
    parser.add_argument('--corte-osm')
    parser.add_argument('--avisos')
    args=parser.parse_args()
    if args.rios and args.cuerpos and args.corte_osm:
        records=waters(args.rios,args.cuerpos,args.corte_osm)
        publish('atlas-agua.json',records)
        print(len(records),'elementos hídricos')
    if args.avisos:
        records=weather(args.avisos)
        publish('atlas-avisos.json',records)
        print(len(records),'avisos espaciales')
