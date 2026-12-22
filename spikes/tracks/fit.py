# Shrinks real circuits (f1-circuits.geojson, MIT, github.com/bacinger/f1-circuits) to toy size and reports which stay drivable.
# First download f1-circuits.geojson from that repository into this folder.
# usage: python3 -I spikes/tracks/fit.py [id reach]   -> table, or the control points of one circuit
import json, math, sys, os
here = os.path.dirname(os.path.abspath(__file__)); N = 512
data = {f['properties']['id']: f for f in json.load(open(here + '/f1-circuits.geojson'))['features']}
def even(q, n):
    at = [0]
    for i, p in enumerate(q): at.append(at[-1] + math.dist(p, q[(i + 1) % len(q)]))
    out, k = [], 0
    for i in range(n):
        d = i / n * at[-1]
        while at[k + 1] < d: k += 1
        u = (d - at[k]) / ((at[k + 1] - at[k]) or 1); a, b = q[k], q[(k + 1) % len(q)]; out.append((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u))
    return out
def bend(p):
    n = len(p); best = 1e9
    for i in range(n):
        a, b, c = p[i - 5], p[i], p[(i + 5) % n]; area = abs((b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])) / 2
        best = min(best, math.dist(a, b) * math.dist(b, c) * math.dist(a, c) / (4 * area + 1e-9))
    return best
def fit(key, reach):
    c = data[key]['geometry']['coordinates']; lat = math.radians(sum(p[1] for p in c) / len(c)); q = [(p[0] * math.cos(lat), -p[1]) for p in c]
    if math.dist(q[0], q[-1]) < 1e-9: q.pop()
    # turn the long side horizontal, centre, scale
    best = min(range(0, 180, 3), key=lambda a: (lambda ys: max(ys) - min(ys))([p[0] * math.sin(math.radians(a)) + p[1] * math.cos(math.radians(a)) for p in q])); a = math.radians(best)
    q = [(p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a)) for p in q]
    xs, ys = [p[0] for p in q], [p[1] for p in q]; mx, my = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2; k = reach / ((max(xs) - min(xs)) / 2)
    p = even([((x - mx) * k, (y - my) * k) for x, y in q], N); passes = 0
    while bend(p) < 8 and passes < 3000:
        for _ in range(10): p = [((p[i-1][0] + 2*p[i][0] + p[(i+1) % N][0]) / 4, (p[i-1][1] + 2*p[i][1] + p[(i+1) % N][1]) / 4) for i in range(N)]
        p = even(p, N); passes += 10
    L = sum(math.dist(p[i], p[(i + 1) % N]) for i in range(N)); s = L / N; gap = 1e9
    for i in range(0, N, 2):
        for j in range(i + 1, i + N // 2):
            if (j - i) * s > 34: gap = min(gap, math.dist(p[i], p[j % N]))
    return p, passes, bend(p), L, gap, max(abs(v[1]) for v in p)
if len(sys.argv) > 2:
    p = fit(sys.argv[1], float(sys.argv[2]))[0]; print(json.dumps([round(v, 1) for i in range(0, N, 4) for v in p[i]], separators=(',', ':')))
else:
    print('id       reach passes bend length gap height')
    for key in 'it-1922 br-1940 gb-1948 mc-1929 es-1991 be-1925 it-1953 us-2012 at-1969 hu-1986 de-1927'.split():
        for reach in (110, 140):
            _, n, b, L, g, h = fit(key, reach); print(f'{key}  {reach}  {n:4d}  {b:5.1f}  {L:5.0f}  {g:5.1f}  {h:4.0f}')
