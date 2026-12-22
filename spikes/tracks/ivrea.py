# Makes tracks/ivrea.json and tracks/ivrea-officine.json from OpenStreetMap, at real size: the road is wider than the
# real one, and the real buildings stand on it. Data (c) OpenStreetMap contributors, ODbL. To download it again:
#   curl -A track-maker/1.0 --data-urlencode data@spikes/tracks/ivrea.overpassql -o spikes/tracks/ivrea-osm.json https://overpass-api.de/api/interpreter
# usage: python3 -I spikes/tracks/ivrea.py [folder for a picture of each track]
import heapq, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); TRACKS = os.path.join(HERE, '..', '..', 'tracks')
LAT, LON, WIDTH, TALL, STEP, DIG, RAMP = 45.4665, 7.8740, 34, 2, 20, 5, 65
data = json.load(open(os.path.join(HERE, 'ivrea-osm.json')))['elements']
def xy(p): return ((p['lon'] - LON) * 111320 * math.cos(math.radians(LAT)), (LAT - p['lat']) * 110574)  # metres; y grows to the south, like on the screen
tag = lambda e: e.get('tags', {})

# ---------- the ground: TINITALY by INGV, a 10 metre grid without buildings, CC BY 4.0, https://doi.org/10.13127/tinitaly/1.1
#   curl -A track-maker/1.0 -o spikes/tracks/ivrea-dem.tif "https://tinitaly.pi.ingv.it/TINItaly_1_1/wcs?service=WCS&version=1.0.0&request=GetCoverage&coverage=TINItaly_1_1:tinitaly_dem&crs=EPSG:4326&bbox=7.855,45.448,7.895,45.480&width=312&height=356&format=GeoTIFF"
from PIL import Image
DEM = Image.open(os.path.join(HERE, 'ivrea-dem.tif')); dem = DEM.load(); W, S, E, N = 7.855, 45.448, 7.895, 45.480
def ground(x, y):  # metres above the sea at a place on the map
    u = ((x / (111320 * math.cos(math.radians(LAT))) + LON) - W) / (E - W) * DEM.width - .5; v = (N - (LAT - y / 110574)) / (N - S) * DEM.height - .5
    i, j = max(0, min(DEM.width - 2, int(u))), max(0, min(DEM.height - 2, int(v))); a, b = max(0, min(1, u - i)), max(0, min(1, v - j)); near = [dem[i, j], dem[i + 1, j], dem[i, j + 1], dem[i + 1, j + 1]]
    assert min(near) > 0, f'no height at {x:.0f}, {y:.0f}'
    return (near[0] * (1 - a) + near[1] * a) * (1 - b) + (near[2] * (1 - a) + near[3] * a) * b
line = lambda e: [xy(p) for p in e['geometry'] if p]

# ---------- small geometry
def near_line(q, p, closed=False):  # distance from a line, metres along it, direction there
    best, m = (1e9, 0, 0), 0
    for a, b in zip(p, p[1:] + (p[:1] if closed else [])):
        l = math.dist(a, b)
        if not l: continue
        u = max(0, min(1, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / l ** 2)); d = math.dist(q, (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u))
        if d < best[0]: best = (d, m + l * u, math.atan2(b[1] - a[1], b[0] - a[0]))
        m += l
    return best
def inside(q, p):
    c = False
    for a, b in zip(p, p[1:] + p[:1]):
        if (a[1] > q[1]) != (b[1] > q[1]) and q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c
area = lambda p: abs(sum(a[0] * b[1] - a[1] * b[0] for a, b in zip(p, p[1:] + p[:1]))) / 2
middle = lambda p: (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))
def thin(q, by):  # Douglas-Peucker: keep only the corners that change the shape by more than this
    if len(q) < 3: return q
    a, b = q[0], q[-1]; l = math.dist(a, b); off = [abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l if l else math.dist(a, c) for c in q[1:-1]]; k = max(range(len(off)), key=off.__getitem__) + 1
    return thin(q[:k + 1], by)[:-1] + thin(q[k:], by) if off[k - 1] > by else [a, b]
def outline(p, by=0.6):
    p = p[:-1] if p[0] == p[-1] else p; far = max(range(len(p)), key=lambda i: math.dist(p[0], p[i])); return thin(p[:far + 1], by)[:-1] + thin(p[far:] + p[:1], by)[:-1]
def rings(e):  # the closed outer lines of an element. A big one is stored in pieces: put them back together
    if 'geometry' in e: g = line(e); return [g] if len(g) > 3 and g[0] == g[-1] else []
    parts, out = [line(m) for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')], []
    while parts:
        g = parts.pop()
        while g[0] != g[-1]:
            k = next((i for i, q in enumerate(parts) if g[-1] in (q[0], q[-1])), None)
            if k is None: break
            q = parts.pop(k); g += (q if q[0] == g[-1] else q[::-1])[1:]
        if g[0] == g[-1] and len(g) > 3: out.append(g)
    return out
def clip(p, box):  # the part of a shape inside a rectangle
    for axis, side, lim in ((0, 1, box[0]), (0, -1, box[1]), (1, 1, box[2]), (1, -1, box[3])):
        out = []
        for a, b in zip(p, p[1:] + p[:1]):
            u, v = (a[axis] - lim) * side, (b[axis] - lim) * side
            if u >= 0: out.append(a)
            if (u >= 0) != (v >= 0): k = u / (u - v); out.append((a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k))
        p = out
        if not p: return p
    return p

# ---------- streets
KIND = {'motorway': 8, 'trunk': 8, 'primary': 8, 'secondary': 8, 'tertiary': 7, 'residential': 6, 'unclassified': 6, 'living_street': 5, 'pedestrian': 5, 'service': 4.5}
kind = lambda e: tag(e).get('highway', '').replace('_link', '')
def wide(e):
    try: return min(14, float(tag(e)['width']))
    except (KeyError, ValueError): return max(KIND[kind(e)] - (2 if '_link' in tag(e)['highway'] else 0), float(tag(e).get('lanes', '1').split(';')[0]) * 3.3)
ways = [e for e in data if e['type'] == 'way' and kind(e) in KIND and 'geometry' in e and tag(e).get('area') != 'yes']
def route(stops, legal, main):  # the shortest way through these places
    graph, names = {}, {}
    for e in ways:
        if main and kind(e) not in ('primary', 'secondary'): continue
        g = [tuple(round(v, 1) for v in q) for q in line(e)]; one = legal and (tag(e).get('oneway') == 'yes' or tag(e).get('junction') == 'roundabout')
        for a, b in zip(g, g[1:]):
            l = math.dist(a, b) * (1 if kind(e) in ('primary', 'secondary') else 1.5); graph.setdefault(a, {}); graph.setdefault(b, {}); graph[a][b] = l; names[a, b] = names[b, a] = tag(e).get('name', '')
            if not one: graph[b][a] = l
    big = {tuple(round(v, 1) for v in q) for e in ways if kind(e) in ('primary', 'secondary') for q in line(e)}  # a stop on a main road should not end up on the side street next to it
    at = [min(graph, key=lambda q: math.dist((x, -y), q) - (25 if q in big else 0)) for x, y in stops]; out = []
    for a, b in zip(at, at[1:] + at[:1]):
        best, back, todo = {a: 0}, {}, [(0, a)]
        while todo:
            d, p = heapq.heappop(todo)
            if p == b: break
            if d > best[p]: continue
            for q, l in graph[p].items():
                if d + l < best.get(q, 1e9): best[q] = d + l; back[q] = p; heapq.heappush(todo, (d + l, q))
        part = [b]
        while part[-1] != a: part.append(back[part[-1]])
        out += part[::-1][:-1]
    return out, names
def even(p, n):
    at = [0]
    for a, b in zip(p, p[1:] + p[:1]): at.append(at[-1] + math.dist(a, b))
    out, k = [], 0
    for i in range(n):
        d = i / n * at[-1]
        while at[k + 1] < d: k += 1
        u = (d - at[k]) / ((at[k + 1] - at[k]) or 1); a, b = p[k], p[(k + 1) % len(p)]; out.append((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u))
    return out
def soften(ring):  # round the corners only where the wide road would fold onto itself
    n = round(sum(math.dist(a, b) for a, b in zip(ring, ring[1:] + ring[:1])) / 4); P = even(ring, n)
    def radius(i, k=3): a, b, c = P[i - k], P[i], P[(i + k) % n]; s = abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; return math.dist(a, b) * math.dist(b, c) * math.dist(a, c) / (4 * s + 1e-9)
    for _ in range(6000):
        tight = {(i + k) % n for i in range(n) if radius(i) < WIDTH / 2 + 6 for k in range(-6, 7)}
        if not tight: break
        P = even([tuple((P[i - 1][d] + 2 * P[i][d] + P[(i + 1) % n][d]) / 4 for d in (0, 1)) if i in tight else P[i] for i in range(n)], n)
    return P

def make(file, name, hint, order, stops, legal, main, landmarks, start=None):
    ring, street_of = route(stops, legal, main); P = soften(ring); n = len(P)
    if start: k = min(range(n), key=lambda k: math.dist(P[k], (start[1], -start[2]))); P = P[k:] + P[:k]  # the lap begins at the point closest to this place
    long = sum(math.dist(a, b) for a, b in zip(P, P[1:] + P[:1]))
    off = max(near_line(q, P, True)[0] for q in even(ring, 600)); road = lambda q: near_line(q, P, True)
    print(f'\n{name}: {long:.0f} m, real street at most {off:.1f} m from the middle of the track')
    box = (min(q[0] for q in P) - 130, max(q[0] for q in P) + 130, min(q[1] for q in P) - 130, max(q[1] for q in P) + 130)
    def close(p, by): return any(box[0] < q[0] < box[1] and box[2] < q[1] < box[3] for q in p) and (inside(middle(p), P) or min(road(q)[0] for q in p) < by)
    # streets, with the piece of route they belong to
    used = {frozenset(x) for x in zip(ring, ring[1:] + ring[:1])}; streets = []
    for e in ways:
        g = line(e); r = [tuple(round(v, 1) for v in q) for q in g]; mine = any(frozenset(x) in used for x in zip(r, r[1:]))
        if (kind(e) != 'service' or mine) and close(g, 110): streets.append((e, thin(g, 0.4), mine))
    islands = [[p for p in rounds if math.dist(middle(p), middle(q)) < 1][0] for rounds in [round_middles()] for q in rounds if road(middle(q))[0] < WIDTH / 2]
    # buildings
    solid, special = [], []
    for e in data:
        t = tag(e)
        if 'building' not in t and t.get('historic') != 'castle' or t.get('building') == 'roof': continue
        try: h = float(t.get('building:levels', 3)) * 3.2
        except ValueError: h = 9.6
        for g in rings(e)[:1]:
            hit = next((l for l in landmarks if e['id'] == l['id']), None)
            p = outline(g, 0.6)
            if len(p) < 3 or area(p) < 14: continue
            if hit: special.append((hit, p)); continue
            if not close(p, 75) or area(p) < 40 and road(middle(p))[0] > WIDTH / 2 + 3: continue
            if min(road(q)[0] for q in p + [middle(p)]) > WIDTH / 2 + 4: p = outline(g, 1.2)
            if len(p) > 2: solid.append((round(max(4, h), 1), p))
    solid = [s for s in solid if not any(inside(middle(s[1]), p) for _, p in special) and not any(inside(middle(i), s[1]) for i in islands)]
    # streets that go under a building
    passages = []
    for e in ways:
        if tag(e).get('tunnel') != 'building_passage': continue
        g = line(e)
        if min(road(q)[0] for q in g) > WIDTH / 2: continue
        try: h = float(tag(e).get('maxheight', 3.5))
        except ValueError: h = 3.5
        covered = any(inside(middle(g), p) for _, p in solid) or any(inside(middle(g), p) for _, p in special); passages.append({'width': 7, 'height': h, 'path': r1(g)}); print('  passage under a building:', tag(e).get('name'), h, 'm', 'inside a building' if covered else 'on its own', [round(v) for v in middle(g)])
        if not covered:  # the map has only the street: add the part of the building above it
            a, b = g[0], g[-1]; l = math.dist(a, b); x, y = -(b[1] - a[1]) / l * 5, (b[0] - a[0]) / l * 5; solid.append((9.6, [(a[0] + x, a[1] + y), (b[0] + x, b[1] + y), (b[0] - x, b[1] - y), (a[0] - x, a[1] - y)], h))
    # is the real street really free? Every point of the route, seen as a car would
    shut = [tuple(round(v) for v in q) for q in even(ring, int(long / 3)) if any(len(s) < 3 and inside(q, s[1]) for s in solid) or any(inside(q, p) for _, p in special)]; shut = [q for q in shut if not any(near_line(q, [tuple(v) for v in p['path']])[0] < 6 for p in passages)]
    print('  buildings', len(solid), 'corners', sum(len(s[1]) for s in solid), 'islands', len(islands), 'route inside a building at', shut[:12])
    # what is painted or stands on the streets
    def nodes(test, far): return [xy(e) for e in data if e['type'] == 'node' and test(tag(e)) and road(xy(e))[0] < far]
    def at(q): return min(((*near_line(q, g), wide(e)) for e, g, _ in streets), key=lambda v: v[0])
    crossings = []
    for q in nodes(lambda t: t.get('highway') == 'crossing' or 'crossing' in t, 90):
        d, _, a, w = at(q)
        if d < 2 and all(math.dist(q, c[:2]) > 5 for c in crossings): crossings.append([round(q[0], 1), round(q[1], 1), round(math.degrees(a)), round(w, 1)])
    lights = []
    for q in nodes(lambda t: t.get('highway') == 'traffic_signals' or t.get('crossing') == 'traffic_signals', 90):
        d, _, a, w = at(q); k = w / 2 + 1; q = (q[0] - math.sin(a) * k, q[1] + math.cos(a) * k)
        if all(math.dist(q, c) > 12 for c in lights): lights.append(q)
    bumps = []
    for q in nodes(lambda t: t.get('traffic_calming') in ('hump', 'bump', 'table', 'cushion'), 8):
        m = road(q)[1]
        if all(abs(m - b) > 8 for b in bumps): bumps.append(m)
    water = []
    for e in data:
        if tag(e).get('natural') != 'water': continue
        for g in rings(e):
            g = clip(g[:-1], box); g = thin(g, 1) if len(g) > 3 else g
            for i in range(int((box[1] - box[0]) / 60) + 1):
                for j in range(int((box[3] - box[2]) / 60) + 1):
                    c = clip(g, (box[0] + i * 60, box[0] + i * 60 + 60, box[2] + j * 60, box[2] + j * 60 + 60)) if g else []
                    if len(c) > 2 and area(c) > 20: water.append(c)
    parks = [outline(g, 1.5) for e in data if tag(e).get('leisure') in ('park', 'garden') for g in rings(e) if close(g, 60)]
    trees = [q for q in nodes(lambda t: t.get('natural') == 'tree', 90) if road(q)[0] > WIDTH / 2 + 2]
    rails = [thin(line(e), 0.5) for e in data if tag(e).get('railway') == 'rail' and tag(e).get('tunnel') != 'yes' and 'geometry' in e and close(line(e), 110)]
    rails = [part for g in rails for part in [[q for q in g if box[0] < q[0] < box[1] and box[2] < q[1] < box[3]]] if len(part) > 1]
    # names: each street of the route once, in the middle of the piece we drive on
    length, spot = {}, {}
    for a, b in zip(ring, ring[1:] + ring[:1]): s = street_of[a, b]; length[s] = length.get(s, 0) + math.dist(a, b); spot.setdefault(s, []).append(a)
    names = [[s, *spot[s][len(spot[s]) // 2]] for s in length if s and length[s] > 90] + [[l['name'], *middle(p)] for l, p in special if not l.get('quiet')]
    river = [c for c in water if area(c) > 3000]; names += [['Dora Baltea', *middle(min(river, key=lambda c: road(middle(c))[0]))]] if river else []
    marks = []
    for l, p in special:
        m = {'name': l['name'], 'height': l['height'], **{k: l[k] for k in ('floors', 'facade', 'logo') if k in l}, 'outline': r1(p)}
        if l.get('chimneys'): c = middle(p); m['towers'] = [[round(c[0] + k * 5, 1), round(c[1] + k * 3, 1), 1.6, 24] for k in (-1, 0, 1)]
        if l.get('towers'):
            corner = lambda a: max(p, key=lambda q: q[0] * math.cos(a) + q[1] * math.sin(a)); c = middle(p); turn = max((k * math.pi / 36 for k in range(18)), key=lambda a: sum(math.dist(c, corner(a + n * math.pi / 2)) for n in range(4)))
            m['towers'] = [[round(c[0] + (q[0] - c[0]) * .9, 1), round(c[1] + (q[1] - c[1]) * .9, 1), 5.5, 20 if n == 0 else 32] for n in range(4) for q in [corner(turn + n * math.pi / 2)]]  # one is cut short, as in real life. Which one is a guess: the map does not say
        marks.append(m); print('  landmark', l['name'], [round(v) for v in middle(p)], 'size', round(area(p)), 'm2, from the middle of the track', round(min(road(q)[0] for q in p)), 'm')
    assert len(marks) == len(landmarks), 'a landmark is missing'
    track = {'name': name, 'hint': hint, 'order': order, 'credits': '© OpenStreetMap contributors · TINITALY, INGV (CC BY 4.0)',**({'start': start[0]} if start else {}), 'width': WIDTH, 'path': r1(P[::2]), 'bumps': sorted(round(b, 1) for b in bumps), 'passages': passages,
             'streets': [{'width': round(wide(e), 1), 'path': r1(g), **({'line': True} if tag(e).get('oneway') != 'yes' and tag(e).get('junction') != 'roundabout' and wide(e) > 6 else {})} for e, g, _ in streets],
             'crossings': crossings, 'lights': r1(lights), 'rails': [r1(g) for g in rails], 'trees': r1(trees), 'parks': [r1(g) for g in parks if len(g) > 2], 'water': [r1(g) for g in water],
             'names': [[s, round(x), round(y)] for s, x, y in names], 'landmarks': marks,
             'buildings': [{'height': 1.5, 'island': True, 'outline': r1(p)} for p in islands] + [{'height': s[0], **({'from': s[2]} if len(s) > 2 else {}), 'outline': r1(s[1])} for s in solid]}
    for thing in track['buildings'] + marks + passages:  # everything is TALL times higher than in reality: from above, the real town looks flat
        for k in ('height', 'from'):
            if k in thing: thing[k] = round(thing[k] * TALL, 1)
        for t in thing.get('towers', []): t[3] *= TALL
    # the ground as a grid: one height every STEP metres, in tenths of a metre above the lowest place, TALL times steeper than in reality
    all_x, all_y = ([q[k] for p in [P] + [s[1] for s in solid] + [p for _, p in special] for q in p] for k in (0, 1)); x0, y0 = min(all_x) - 100, min(all_y) - 100; nx, ny = (int((max(v) + 100 - o) / STEP) + 2 for v, o in ((all_x, x0), (all_y, y0)))
    z = [[ground(x0 + i * STEP, y0 + j * STEP) for i in range(nx)] for j in range(ny)]; low, up = min(map(min, z)), max(map(max, z)); track['ground'] = {'x': round(x0, 1), 'y': round(y0, 1), 'step': STEP, 'rows': [[round((v - low) * TALL * 10) for v in row] for row in z]}
    # the road: the ground under it, straight across bridges (the ground there is the river bed), and smooth, because a car feels every step
    spans = [line(e) for e in ways if tag(e).get('bridge') not in (None, 'no') and any(frozenset(x) in used for x in zip(*[[tuple(round(v, 1) for v in q) for q in line(e)][k:] for k in (0, 1)]))]
    on = [ground(*q) for q in P]; over = [any(near_line(q, g)[0] < 10 for g in spans) for q in P]; over = [any(over[(i + k) % n] for k in range(-3, 4)) for i in range(n)]; first = over.index(False)
    i = first
    while i < first + n:
        if not over[i % n]: i += 1; continue
        j = i
        while over[j % n]: j += 1
        a, b = on[(i - 1) % n], on[j % n]; print(f'  bridge, {(j - i) * 4} m long, from {a:.0f} to {b:.0f} m')
        for k in range(i, j): on[k % n] = a + (b - a) * (k - i + 1) / (j - i + 1)
        i = j
    for _ in range(40): on = [(on[i - 1] + 2 * on[i] + on[(i + 1) % n]) / 4 for i in range(n)]
    for w in passages:  # the ground data does not know the underpasses. DIG is how deep it is, as people from Ivrea tell it; RAMP, how long the slopes are, is a guess
        far = [near_line(q, [tuple(v) for v in w['path']])[0] for q in P]
        if min(far) < 6: on = [v - DIG * (.5 + .5 * math.cos(math.pi * min(1, max(0, d - 4) / RAMP))) for v, d in zip(on, far)]; print(f'  underpass dug {DIG} m deep')
    # the start is level: a car that has learned nothing yet cannot leave a hill
    hold = lambda m: 1 if -16 <= m <= 24 else .5 + .5 * math.cos(math.pi * min(1, (m - 24 if m > 0 else -16 - m) / 30))
    on = [v + (on[0] - v) * hold(m) for i, v in enumerate(on) for m in [(i if i < n / 2 else i - n) * long / n]]
    steep = max(abs(on[(i + 5) % n] - on[i]) / 20 for i in range(n)); track['height'] = [[round(i * long / n, 1), round((on[i] - low) * TALL, 2)] for i in range(0, n, 4)]; print(f'  steepest {steep * 100:.0f}% in reality, {steep * TALL * 100:.0f}% here')
    print(f'  ground {low:.0f} to {up:.0f} m above the sea, the road {min(on):.0f} to {max(on):.0f}')
    rows = [f'  {json.dumps(k)}: ' + ('[\n' + ',\n'.join('    ' + json.dumps(b, ensure_ascii=False) for b in v) + '\n  ]' if k in ('buildings', 'streets', 'landmarks', 'water') else json.dumps(v, ensure_ascii=False)) for k, v in track.items()]
    open(os.path.join(TRACKS, file + '.json'), 'w').write('{\n' + ',\n'.join(rows) + '\n}\n'); print('  streets', len(streets), 'crossings', len(crossings), 'lights', len(lights), 'bumps', track['bumps'], 'trees', len(trees), 'water', len(water), 'rails', len(rails), 'names', [s[0] for s in names], os.path.getsize(os.path.join(TRACKS, file + '.json')), 'bytes')
    if len(sys.argv) > 1:
        poly = lambda p, c, extra='': f'<polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in p)}" {extra} fill="{c}"/>'; pl = lambda p, c, w: f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in p)}" fill="none" stroke="{c}" stroke-width="{w}"/>'
        svg = ''.join(poly(w, '#9cf') for w in water) + ''.join(poly(w, '#cec') for w in parks) + poly(P, 'none', f'stroke="#ddd" stroke-width="{WIDTH}"') + ''.join(pl(g, '#f88' if m else '#aaa', wide(e)) for e, g, m in streets) + ''.join(pl(g, '#000', 1) for g in rails) + ''.join(poly(s[1], '#357') for s in solid) + ''.join(poly(p, '#f80') for _, p in special) + ''.join(poly(p, '#0a0') for p in islands) + poly(P, 'none', 'stroke="#d00" stroke-width=".7"') + f'<circle cx="{P[0][0]:.1f}" cy="{P[0][1]:.1f}" r="7" fill="#0c0"/>' + ''.join(f'<text x="{x}" y="{y}" font-size="15">{s}</text>' for s, x, y in names)
        w, h = box[1] - box[0], box[3] - box[2]; open(os.path.join(sys.argv[1], file + '.svg'), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box[0]:.0f} {box[2]:.0f} {w:.0f} {h:.0f}" width="1500" height="{1500 * h / w:.0f}"><rect x="{box[0]:.0f}" y="{box[2]:.0f}" width="{w:.0f}" height="{h:.0f}" fill="#fff"/>{svg}</svg>')
r1 = lambda p: [[round(x, 1), round(y, 1)] for x, y in p]
def round_middles():  # the green middle of every roundabout: join its pieces, then leave out the lane that goes round
    left, out = [line(e) for e in ways if tag(e).get('junction') == 'roundabout' or tag(e).get('name') == 'Piazza Gino Pistoni' and max(q[0] for q in line(e)) < -160], []
    while left:
        g, grew = list(left.pop()), True
        while grew:
            k = next((i for i, q in enumerate(left) if set(q) & set(g)), None); grew = k is not None
            if grew: g += left.pop(k)
        x, y = [q[0] for q in g], [q[1] for q in g]; c = ((min(x) + max(x)) / 2, (min(y) + max(y)) / 2); a, b = (max(1, (max(v) - min(v)) / 2 - 4) for v in (x, y)); out.append([(c[0] + a * math.cos(k * math.pi / 7), c[1] + b * math.sin(k * math.pi / 7)) for k in range(14)])
    return out

# places to go through, read from the map: metres east and north of the middle of town
CASTLE = {'id': 1856403, 'name': 'Castello', 'height': 18, 'towers': True}
# The buildings of "Ivrea, citta industriale del XX secolo" (UNESCO, 2018), matched by hand to the numbered map on
# www.ivreacittaindustriale.it. Floors come from the page of each building; where it says nothing, floors and height are a guess, marked (?)
UNESCO = [
    {'id': 188411780, 'name': 'Officine H · Fablab Ivrea', 'height': 14, 'floors': 3, 'facade': 'glass', 'logo': True},
    {'id': 162150668, 'name': 'Officine ICO', 'height': 16, 'floors': 3, 'facade': 'glass'},
    {'id': 162150670, 'name': 'Fabbrica in mattoni rossi', 'height': 9, 'floors': 2, 'facade': 'brick'},  # the map has no name for this end of the works: matched by its place at the start of Via Jervis (?)
    {'id': 188154710, 'name': 'Centro dei Servizi Sociali', 'height': 11, 'floors': 3, 'facade': 'bands'},
    {'id': 188154706, 'name': 'Asilo Nido', 'height': 4.5, 'floors': 1, 'facade': 'bands'},
    {'id': 188154702, 'name': 'Borgo Olivetti', 'height': 13, 'floors': 4, 'facade': 'bands'},
    *({'id': i, 'name': 'Casa di Borgo Olivetti', 'height': 7, 'quiet': True} for i in (188154809, 188154864, 188154783, 188154787, 188154760, 188154848, 258128828)),  # (?)
    {'id': 188154866, 'name': 'Centrale termica', 'height': 12, 'floors': 2, 'facade': 'glass', 'chimneys': True},  # (?) but the three chimneys are real
    {'id': 188154887, 'name': 'Ex falegnameria', 'height': 11, 'floors': 3, 'facade': 'glass'},  # (?)
    {'id': 162151300, 'name': 'Centro Studi', 'height': 11, 'floors': 3, 'facade': 'bands'},  # (?)
    {'id': 106228726, 'name': 'Mensa', 'height': 13, 'floors': 4, 'facade': 'bands'},
    {'id': 188154895, 'name': 'Ex Sertec', 'height': 10, 'floors': 3, 'facade': 'bands'},  # (?)
    {'id': 162146277, 'name': 'Talponia', 'height': 4, 'floors': 1, 'facade': 'glass'},  # two floors, but buried in the hill
    {'id': 70976155, 'name': 'Palazzo Uffici', 'height': 28, 'floors': 8, 'facade': 'glass'},  # (?)
    {'id': 119563878, 'name': 'Nuovo Palazzo Uffici', 'height': 22, 'floors': 6, 'facade': 'bands'},
]
STATION = [{'id': 178547163, 'name': 'Stazione', 'height': 9}, {'id': 64733710, 'name': 'Buffet della stazione', 'height': 5, 'quiet': True}]
RING = [(60, -107), (400, -122), (512, -50), (440, 315), (240, 405), (-60, 220), (-190, 60), (-278, -90)]  # anticlockwise: the one-way streets allow nothing else
make('ivrea', 'Ivrea', 'La circonvallazione, con i palazzi veri in mezzo', 14, RING + [(-138, -186), (-29, -104)], True, True, [CASTLE])
make('ivrea-officine', 'Ivrea, Officine H', 'Dal Fablab al castello e ritorno, tra i palazzi Olivetti', 15, [(-36, -922), (58, -870), (110, -812), (185, -812), (210, -895), (322, -870), (190, -629), (80, -510), (-45, -372), (-138, -186), (-29, -104)] + RING
     + [(-250, -188), (-225, -205), (-235, -240), (-160, -312), (-126, -345), (-97, -420), (-60, -500), (0, -589), (-60, -650), (-95, -690), (-20, -805), (-80, -843), (-52, -894)], False, False, [CASTLE, *UNESCO, *STATION], ('FABLAB IVREA', -24, -934.5))  # some of these streets are one-way: closed to traffic for the race
