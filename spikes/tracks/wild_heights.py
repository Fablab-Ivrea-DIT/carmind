# Downloads the real heights for the wild tracks (wild.py) and keeps them as small grids. Needs Pillow.
# usage: python3 -I spikes/tracks/wild_heights.py [folder for a picture of each place]
#   Grand Canyon, Streif: Terrain Tiles, https://registry.opendata.aws/terrain-tiles/ (USGS 3DEP; DGM Oesterreich, data.gv.at)
#   Vesuvio: TINITALY by INGV, CC BY 4.0, https://doi.org/10.13127/tinitaly/1.1
import io, json, math, os, sys, urllib.request
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
PLACES = {  # west, south, east, north, metres between two heights
    'canyon': (-112.20, 36.00, -111.98, 36.24, 60), 'vesuvio': (14.395, 40.798, 14.457, 40.846, 15), 'streif': (12.355, 47.418, 12.402, 47.449, 12)}
get = lambda url: Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'track-maker/1.0'}), timeout=60).read()))

def tiles(zoom):  # heights packed in the colours of web map tiles
    kept = {}
    def at(lon, lat):
        n = 2 ** zoom * 256; x = (lon + 180) / 360 * n - .5; y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n - .5
        def one(i, j):
            k = (i // 256, j // 256)
            if k not in kept: kept[k] = get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{k[0]}/{k[1]}.png').convert('RGB').load()
            r, g, b = kept[k][i % 256, j % 256]; return r * 256 + g + b / 256 - 32768
        i, j = int(x), int(y); a, b = x - i, y - j
        return (one(i, j) * (1 - a) + one(i + 1, j) * a) * (1 - b) + (one(i, j + 1) * (1 - a) + one(i + 1, j + 1) * a) * b
    return at

def tinitaly(w, s, e, n):
    url = f'https://tinitaly.pi.ingv.it/TINItaly_1_1/wcs?service=WCS&version=1.0.0&request=GetCoverage&coverage=TINItaly_1_1:tinitaly_dem&crs=EPSG:4326&bbox={w},{s},{e},{n}&width=520&height=530&format=GeoTIFF'
    im = get(url); px = im.load()
    return lambda lon, lat: px[max(0, min(im.width - 1, int((lon - w) / (e - w) * im.width))), max(0, min(im.height - 1, int((n - lat) / (n - s) * im.height)))]

for name, (w, s, e, n, step) in PLACES.items():
    lat, lon = (s + n) / 2, (w + e) / 2; kx, ky = 111320 * math.cos(math.radians(lat)), 110574
    at = tinitaly(w, s, e, n) if name == 'vesuvio' else tiles(13 if name == 'canyon' else 14)
    nx, ny = int((e - w) * kx / step), int((n - s) * ky / step)
    rows = [[round(at(w + (i + .5) * step / kx, n - (j + .5) * step / ky), 1) for i in range(nx)] for j in range(ny)]
    json.dump({'lon': lon, 'lat': lat, 'step': step, 'x': -nx * step / 2, 'y': -ny * step / 2, 'rows': rows}, open(os.path.join(HERE, name + '-heights.json'), 'w'))
    lo, hi = min(map(min, rows)), max(map(max, rows)); print(name, nx, 'x', ny, 'heights,', f'{nx * step} x {ny * step} m, from {lo:.0f} to {hi:.0f} m')
    if len(sys.argv) > 1:
        im = Image.new('RGB', (nx, ny)); p = im.load()
        for j in range(ny):
            for i in range(nx):
                v = (rows[j][i] - lo) / (hi - lo); l = (rows[j][i] - rows[max(0, j - 1)][max(0, i - 1)]) / step * 1.2; c = max(0, min(1, .25 + v * .6 - l * .4)); band = 1 if int(rows[j][i] / 100) % 2 else .85
                p[i, j] = (int(255 * c * band), int(215 * c * band), int(170 * c * band))
        z = 1000 / max(nx, ny); im.resize((int(nx * z), int(ny * z))).save(os.path.join(sys.argv[1], name + '.png'))
