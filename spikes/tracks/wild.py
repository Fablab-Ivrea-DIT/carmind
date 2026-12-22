# Makes tracks/canyon.json, tracks/vesuvio.json and tracks/streif.json from real heights. Run wild_heights.py first; the Streif
# and the Colorado river also need OpenStreetMap data (c) OpenStreetMap contributors, ODbL:
#   curl -A track-maker/1.0 --data-urlencode 'data=[out:json];way["piste:type"="downhill"](47.418,12.355,47.449,12.402);out tags geom;' -o spikes/tracks/streif-osm.json https://overpass-api.de/api/interpreter
#   curl -A track-maker/1.0 --data-urlencode 'data=[out:json];way["waterway"="river"]["name"="Colorado River"](36.0,-112.2,36.24,-111.98);out tags geom;' -o spikes/tracks/canyon-osm.json https://overpass-api.de/api/interpreter
# usage: python3 -I spikes/tracks/wild.py [folder for a picture of each track]
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); TRACKS = os.path.join(HERE, '..', '..', 'tracks')
load = lambda name: json.load(open(os.path.join(HERE, name)))
TERRAIN = 'Terrain Tiles'

def make(name, info, route, scale, step, jumps, end=None, soft=30, margin=260, river=None, width=24, ramps=(), names=()):
    """route: points in real metres from the middle of the map. scale: how many times smaller than reality, the same in every
    direction. jumps: (about where, longest) places to look for a gorge to leap over. end: which point of the route is the finish"""
    H = load(name + '-heights.json'); rows, cell = H['rows'], H['step']
    def ground(x, y):  # metres above the sea at a place in the game
        u, v = (x * scale - H['x']) / cell - .5, (y * scale - H['y']) / cell - .5; i, j = max(0, min(len(rows[0]) - 2, int(u))), max(0, min(len(rows) - 2, int(v))); a, b = max(0, min(1, u - i)), max(0, min(1, v - j)); near = [rows[j][i], rows[j][i + 1], rows[j + 1][i], rows[j + 1][i + 1]]
        assert min(near) > -100, f'no height at {x:.0f}, {y:.0f}'
        return (near[0] * (1 - a) + near[1] * a) * (1 - b) + (near[2] * (1 - a) + near[3] * a) * b
    P = [(x / scale, y / scale) for x, y in route]; finish = P[end] if end else None
    for _ in range(4): P = [q for a, b in zip(P, P[1:] + P[:1]) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))]  # cut the corners, until it is a curve
    long = sum(math.dist(a, b) for a, b in zip(P, P[1:] + P[:1])); n = round(long / 4); out, k, m = [], 0, 0; Q = P + P[:1]
    for i in range(n):  # a point every 4 metres
        want = i * long / n
        while m + math.dist(Q[k], Q[k + 1]) < want: m += math.dist(Q[k], Q[k + 1]); k += 1
        u = (want - m) / math.dist(Q[k], Q[k + 1]); out.append((Q[k][0] + (Q[k + 1][0] - Q[k][0]) * u, Q[k][1] + (Q[k + 1][1] - Q[k][1]) * u))
    P, gap = out, long / n; first = min(range(n), key=lambda i: math.dist(P[i], (route[0][0] / scale, route[0][1] / scale))); P = P[first:] + P[:first]; last = min(range(n), key=lambda i: math.dist(P[i], finish)) if end else n
    raw = [ground(*q) for q in P]; holes = []
    for place, longest in jumps:  # near this place, the two edges with the deepest gorge between them
        c = min(range(last), key=lambda i: math.dist(P[i], (place[0] / scale, place[1] / scale))); best = (0, 0, 0)
        for a in range(max(8, c - 30), c + 1):
            for b in range(max(a + 6, c), min(last - 8, a + int(longest / gap)) + 1):
                sag = sum(raw[a] + (raw[b] - raw[a]) * (i - a) / (b - a) - raw[i] for i in range(a, b)) / (b - a) - max(0, raw[b] - raw[a]) * .6 - (b - a) * gap * .03  # deep is good, landing higher than the start is not
                if sag > best[0]: best = (sag, a, b)
        assert best[0] > 0, f'{name}: no gorge near {place}'; holes.append(best[1:]); a, b = best[1:]; print(f'  jump at {a * gap:.0f} m: {(b - a) * gap:.0f} m long, {min(raw[a], raw[b]) / scale - min(raw[a:b]) / scale:.0f} m deep, lands {(raw[b] - raw[a]) / scale:+.0f} m')
    for a, b in holes:
        for i in range(a, b): raw[i] = raw[a] + (raw[b] - raw[a]) * (i - a) / (b - a)
    low = min(ground(*q) for q in P[:last]); z = [v / scale for v in raw]
    if end:  # the way back up is not part of the track: nobody drives there
        for i in range(last, n): z[i] = z[last - 1] + (z[0] - z[last - 1]) * (i - last + 1) / (n - last + 1)
    for _ in range(soft): z = [(z[i - 1] + 2 * z[i] + z[(i + 1) % n]) / 4 for i in range(n)]
    flat = lambda m: 1 if -16 <= m <= 24 else .5 + .5 * math.cos(math.pi * min(1, (m - 24 if m > 0 else -16 - m) / 40))  # a level start: a car that has learned nothing cannot climb
    z = [v + (z[0] - v) * flat((i if i < n / 2 else i - n) * gap) for i, v in enumerate(z)]
    X, Y = [q[0] for q in P[:last]], [q[1] for q in P[:last]]; x0, y0 = min(X) - margin, min(Y) - margin; nx, ny = int((max(X) + margin - x0) / step) + 2, int((max(Y) + margin - y0) / step) + 2
    grid = [[ground(x0 + i * step, y0 + j * step) / scale for i in range(nx)] for j in range(ny)]; base = min(min(map(min, grid)), min(z)) - 1
    track = {**info, 'width': width, 'path': [[round(v, 1) for v in q] for q in (P[::2] if n > 1900 else P)], 'height': [[round(i * gap, 1), round(z[i] - base, 2)] for i in range(0, n, 2 if n > 780 else 1)], 'holes': [[round(a * gap, 1), round(b * gap, 1)] for a, b in holes]}
    if end: track['finish'] = round(last * gap, 1)
    if ramps: track['bumps'] = [round(min(range(last), key=lambda i: math.dist(P[i], (x / scale, y / scale))) * gap, 1) for x, y in ramps]
    if names: track['names'] = [[t, round(x / scale, 1), round(y / scale, 1)] for t, (x, y) in names]
    if river:
        water = []
        for e in river:
            g = [((p['lon'] - H['lon']) * 111320 * math.cos(math.radians(H['lat'])) / scale, (H['lat'] - p['lat']) * 110574 / scale) for p in e['geometry']]; g = [q for q in g if x0 < q[0] < x0 + (nx - 1) * step and y0 < q[1] < y0 + (ny - 1) * step][::3]
            for a, b in zip(g, g[1:]):
                l = math.dist(a, b) or 1; s = (-(b[1] - a[1]) / l * 7, (b[0] - a[0]) / l * 7); f = ((b[0] - a[0]) / l * 3, (b[1] - a[1]) / l * 3); water.append([[round(v, 1) for v in q] for q in ((a[0] + s[0] - f[0], a[1] + s[1] - f[1]), (b[0] + s[0] + f[0], b[1] + s[1] + f[1]), (b[0] - s[0] + f[0], b[1] - s[1] + f[1]), (a[0] - s[0] - f[0], a[1] - s[1] - f[1]))])
        track['water'] = water
    track['ground'] = {'x': round(x0, 1), 'y': round(y0, 1), 'step': step, 'rows': [[round((v - base) * 10) for v in row] for row in grid]}
    inside = [i for i in range(last - 6) if not any(a - 6 < i < b for a, b in holes)]; steep = [(z[i + 5] - z[i]) / (5 * gap) for i in inside if i + 5 < last]
    print(f'{name}: {last * gap:.0f} m, road from {min(z) - base:.0f} to {max(z) - base:.0f} m, steepest {max(steep) * 100:.0f}% up {min(steep) * 100:.0f}% down, ground {nx} x {ny}, highest {max(map(max, grid)) - base:.0f} m')
    order = ['name', 'hint', 'order', 'credits', 'start', 'look', 'width', 'finish', 'holes', 'bumps', 'names', 'path', 'height', 'water', 'ground']; open(os.path.join(TRACKS, name + '.json'), 'w').write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(track[k], ensure_ascii=False)}' for k in order if k in track) + '\n}\n')
    if len(sys.argv) > 1:
        from PIL import Image, ImageDraw
        k = 1100 / max(nx, ny) / step; im = Image.new('RGB', (int(nx * step * k), int(ny * step * k))); p = im.load(); top = max(map(max, grid)) - base
        for j in range(im.height):
            for i in range(im.width):
                x, y = x0 + i / k, y0 + j / k; v = ground(x, y) / scale; l = v - ground(x - 6, y - 6) / scale; c = max(0, min(1, .3 + (v - base) / top * .5 - l * .05)); p[i, j] = (int(255 * c), int(200 * c), int(140 * c))
        d = ImageDraw.Draw(im); at = lambda q: ((q[0] - x0) * k, (q[1] - y0) * k); d.line([at(q) for q in P[:last]] + ([] if end else [at(P[0])]), fill=(20, 212, 255), width=4)
        for a, b in holes: d.line([at(q) for q in P[a:b + 1]], fill=(255, 20, 201), width=8)
        d.ellipse([at(P[0])[0] - 8, at(P[0])[1] - 8, at(P[0])[0] + 8, at(P[0])[1] + 8], fill=(113, 201, 19)); im.save(os.path.join(sys.argv[1], name + '-track.png'))
        w = 1400; g = Image.new('RGB', (w, 300)); d = ImageDraw.Draw(g); t = max(z) - base; d.line([(i / last * w, 290 - (raw_ / scale - base) / t * 280) for i, raw_ in enumerate([ground(*q) for q in P[:last]])], fill=(150, 110, 70), width=2); d.line([(i / last * w, 290 - (v - base) / t * 280) for i, v in enumerate(z[:last])], fill=(20, 212, 255), width=2)
        for a, b in holes: d.line([(a / last * w, 5), (b / last * w, 5)], fill=(255, 20, 201), width=6)
        g.save(os.path.join(sys.argv[1], name + '-profile.png'))

px = lambda x, y: ((x - 372) * 26.53, (y - 500) * 26.52)  # places read on the 1000 pixel picture that wild_heights.py draws
make('canyon', {'name': 'Grand Canyon', 'hint': 'Dal bordo al Colorado, e salti da 100 metri', 'order': 16, 'credits': 'USGS 3DEP, Terrain Tiles · © OpenStreetMap contributors', 'start': 'GRAND CANYON', 'look': 'canyon'},
     [px(*q) for q in [(290, 799), (345, 797), (405, 792), (424, 775), (408, 752), (392, 735), (386, 700), (380, 665), (374, 640), (362, 618), (346, 590), (330, 562), (300, 552), (270, 548), (248, 556), (238, 580), (230, 605), (222, 632), (212, 665), (204, 700), (200, 735), (205, 770), (225, 792), (260, 800)]],
     scale=8, step=20, jumps=[(px(370, 795), 110), (px(346, 590), 92), (px(238, 588), 100)], soft=45, names=[('Colorado', px(290, 592)), ('Bordo sud', px(300, 830))], river=[e for e in load('canyon-osm.json')['elements'] if e['tags'].get('waterway') == 'river'])
px2 = lambda x, y: (x * 5 - 2610, y * 5 - 2647)
make('vesuvio', {'name': 'Vesuvio', 'hint': 'Sali sul cono e salta il cratere', 'order': 17, 'credits': 'TINITALY, INGV (CC BY 4.0)', 'start': 'VESUVIO', 'look': 'lava'},
     [px2(*q) for q in [(250, 790), (300, 745), (360, 690), (420, 637), (470, 592), (523, 547), (575, 500), (625, 455), (650, 405), (620, 355), (560, 325), (480, 325), (400, 345), (320, 370), (245, 420), (190, 500), (165, 590), (160, 680), (180, 760), (212, 795)]], scale=5, step=16, jumps=[(px2(523, 547), 112)], soft=14, margin=95, names=[('Cratere', px2(545, 565)), ('Valle del Gigante', px2(690, 330))])
race = [(-505, 800), (-517, 787), (-572, 717), (-645, 655), (-726, 589), (-782, 523), (-819, 409), (-760, 320), (-644, 249), (-620, 130), (-636, -73), (-600, -250), (-525, -409), (-387, -471), (-190, -560), (12, -694), (150, -800), (274, -928), (350, -1010), (420, -1085)]
make('streif', {'name': 'Streif, Kitzbühel', 'hint': 'La discesa più famosa: 850 metri di dislivello', 'order': 18, 'credits': 'DGM Österreich, data.gv.at, Terrain Tiles · © OpenStreetMap contributors', 'start': 'STREIF', 'look': 'snow'},
     race + [(520, -1130), (600, -1060), (560, -900), (200, -560), (-150, -300), (-330, 100), (-380, 500), (-380, 800), (-430, 870), (-490, 850)], scale=1, step=24, jumps=[], end=len(race) - 1, soft=5,
     ramps=[(-572, 717), (12, -694), (300, -955)], names=[('Mausefalle', (-572, 717)), ('Seidlalm', (-578, -403)), ('Hausbergkante', (12, -694))])  # the three jumps of the race, placed by eye
