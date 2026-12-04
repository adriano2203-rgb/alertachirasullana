"""Self-contained MapLibre fixtures. The vector tile is a synthetic polygon."""
PROVIDER = 'https://tiles.openfreemap.org'
CORS = {'access-control-allow-origin': '*'}

# MVT layer "example", extent 4096, with one polygon covering the entire tile.
TILE = bytes.fromhex(
    '1a22 7802 0a07 6578616d706c65 1212 0801 1803 220c'
    '090000 1a804000008040ff3f00 0f 288020'
)

def provider(route, *, tile=TILE, fill=True):
    path = route.request.url.removeprefix(PROVIDER)
    if path.startswith('/styles/'):
        route.fulfill(headers=CORS, json={
            'version': 8,
            'sources': {'openmaptiles': {'type': 'vector', 'url': PROVIDER+'/planet'}},
            'layers': [
                {'id': 'background', 'type': 'background', 'paint': {'background-color': '#dde5e2'}},
                {'id': 'surface', 'type': 'fill', 'source': 'openmaptiles', 'source-layer': 'example' if fill else 'absent',
                 'paint': {'fill-color': '#b5d9bf' if path.endswith('positron') else '#284b42'}},
            ],
        })
    elif path == '/planet':
        route.fulfill(headers=CORS, json={
            'tilejson': '3.0.0', 'tiles': [PROVIDER+'/fixture/{z}/{x}/{y}.pbf'], 'minzoom': 0, 'maxzoom': 14,
        })
    else:
        route.fulfill(headers=CORS, body=tile, content_type='application/x-protobuf')
