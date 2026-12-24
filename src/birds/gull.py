"""Sculpts the gull in Blender and writes gull.bin beside this file:
    Blender -b -P src/birds/gull.py
x goes sideways, y up and z towards the bill, as in the game. Joints, colours and sizes match plumage.ts."""
import bpy, math, os, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
TRUNK, WING, CLOSED, LEG, TAIL = range(5)
BODY, MANTLE, HEAD, BILL, SHANK, WCOL, PRIM, MIRROR, EDGE, UNDER, EYE, RING, SPOT, TCOL = range(14)
SH = (.05, .05, .05); WRIST = .30; HIP = (.036, -.055, -.005)
def lerp(a, b, t): return a + (b - a) * t
def ss(x, a, b):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def curve(table, z):
    """Catmull-Rom through the rows of a table, along its first column."""
    n = 0
    while n < len(table) - 2 and table[n + 1][0] < z: n += 1
    a, b, c, d = table[max(0, n - 1)], table[n], table[n + 1], table[min(len(table) - 1, n + 2)]
    t = min(1, max(0, (z - b[0]) / (c[0] - b[0])))
    return [.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * (b[k] - c[k]) + d[k] - a[k]) * t ** 3) for k in range(1, len(b))]

class Shape:
    def __init__(s): s.p, s.n, s.info, s.tri = [], [], [], []
    def add(s, P, N, info, tri):
        o = len(s.p); s.p += [tuple(p) for p in P]; s.n += [tuple(n) for n in N]; s.info += info
        s.tri += [tuple(o + i for i in t) for t in tri]
def grid(rows, ring=False):
    R, C = len(rows), len(rows[0]); tri = []
    for i in range(R - 1):
        for j in range(C if ring else C - 1):
            a = i * C + j; b = i * C + (j + 1) % C
            tri += [(a, b, a + C), (b, b + C, a + C)]
    P = [p for r in rows for p in r]; return P, tri
def normals(P, tri):
    P = np.array(P, float); N = np.zeros_like(P); t = np.array(tri)
    f = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
    for k in range(3): np.add.at(N, t[:, k], f)
    return N / np.maximum(1e-12, np.linalg.norm(N, axis=1))[:, None]
def sheet(h, rows, info, ring=False, out=None):
    """`out` gives the direction the faces should look in."""
    P, tri = grid(rows, ring); N = normals(P, tri)
    if out is not None:
        want = np.array([out(p) for p in P])
        if (N * want).sum() < 0: tri = [(a, c, b) for a, b, c in tri]; N = -N
    R, C = len(rows), len(rows[0])
    h.add(P, N, [info(i / (R - 1), j / (C if ring else C - 1), P[i * C + j]) for i in range(R) for j in range(C)], tri)

# ---------- Body, neck, head and thighs: solids melted together and smoothed ----------
SKIN = [ # z, height of the middle, half width, half height
    [-.275, .026, .012, .008], [-.235, .020, .036, .024], [-.17, .010, .060, .049], [-.09, -.002, .079, .073],
    [-.005, -.008, .089, .086], [.07, -.006, .087, .086], [.125, .006, .072, .074], [.17, .017, .056, .057],
    [.21, .031, .045, .046], [.25, .043, .042, .046], [.285, .046, .038, .039]]
def egg(z, a, table=SKIN):
    y, w, h = curve(table, z); s, c = math.sin(a), math.cos(a)
    # Full below, a little flat along the back.
    return (w * s * (1 + .07 * max(0, -c)), y + h * c * (.94 if c > 0 else 1.03), z)
def raw(name, rows):
    P, tri = grid(rows, True); C = len(rows[0]); R = len(rows)
    P = P + [tuple(np.mean(rows[0], axis=0)), tuple(np.mean(rows[-1], axis=0))]
    for j in range(C):
        k = (j + 1) % C; tri += [(R * C, k, j), (R * C + 1, (R - 1) * C + j, (R - 1) * C + k)]
    m = bpy.data.meshes.new(name); m.from_pydata(P, [], tri); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    return o
def ball(name, c, r, tilt=0):
    rows = []
    for i in range(1, 24):
        t = math.pi * i / 24; row = []
        for j in range(32):
            a = 2 * math.pi * j / 32; x, y, z = r[0] * math.sin(t) * math.sin(a), r[1] * math.sin(t) * math.cos(a), r[2] * math.cos(t)
            y, z = y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt); row.append((c[0] + x, c[1] + y, c[2] + z))
        rows.append(row)
    return raw(name, rows)
def apply(o, kind, **k):
    m = o.modifiers.new(kind, kind)
    for a, v in k.items(): setattr(m, a, v)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)
def sculpt():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts = [raw('body', [[egg(z, 2 * math.pi * j / 48) for j in range(48)] for z in np.linspace(-.275, .285, 70)]),
        ball('skull', (0, .0545, .294), (.0435, .0425, .049)), ball('face', (0, .0455, .322), (.031, .0315, .036), .12), ball('chin', (0, .033, .300), (.031, .026, .042), .1)]
    for s in (-1, 1):
        parts.append(ball('cheek', (s * .021, .045, .305), (.0215, .024, .034)))
        parts.append(ball('thigh', (s * .040, -.058, .000), (.024, .040, .034), -.35))
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active
    apply(o, 'REMESH', mode='VOXEL', voxel_size=.0036)
    apply(o, 'SMOOTH', factor=.5, iterations=40)
    return o
def data(o):
    m = o.data; m.calc_loop_triangles()
    return np.array([v.co[:] for v in m.vertices]), np.array([v.normal[:] for v in m.vertices]), [tuple(t.vertices) for t in m.loop_triangles]

rng = random.Random(7)
def bird(near, body):
    h = Shape()
    P0, N0, T0 = data(body); tree = BVHTree.FromPolygons([Vector(p) for p in P0], T0)
    # Even rings laid over the sculpture. Blender's own reduced mesh creases when the neck twists.
    m = 26 if near else 10
    if near: zs = sorted(list(np.linspace(-.268, -.18, 7)) + [-.1665, -.1635] + list(np.linspace(-.145, .085, 13)) + [.1035, .1065] + list(np.linspace(.12, .185, 7)) + [.1985, .2015] + list(np.linspace(.212, .332, 13)) + [.340, .3465, .351, .354, .360])
    else: zs = list(np.linspace(-.268, .10, 8)) + list(np.linspace(.13, .325, 7)) + [.345, .360]
    rows, N = [], []
    for z in zs:
        lean = .030 * math.exp(-((z - .185) / .05) ** 2)   # the collar leans forward at the nape
        row = []
        for k in range(m):
            a = 2 * math.pi * k / m; zz = z + lean * math.cos(a); y = curve(SKIN, min(zz, .285))[0]
            c = Vector((0, y, zz)); d = Vector((math.sin(a), math.cos(a), 0)); q, n, f, _ = tree.ray_cast(c + d * .25, -d)
            if q is None or (q - c).dot(d) < 0: q = c + d * .002; n = Vector((0, 0, 1 if z > 0 else -1)); f = None
            else:
                ids = list(T0[f]); w = 1 / (1e-6 + np.linalg.norm(P0[ids] - np.array(q), axis=1)); n = (N0[ids] * w[:, None]).sum(0)
            n = np.array(n, float); N.append(n / np.linalg.norm(n)); row.append(tuple(q))
        rows.append(row)
    P, T = grid(rows, True); g = normals(P, T)
    if (g * np.array(N)).sum() < 0: T = [(a, c, b) for a, b, c in T]
    info = []
    for r, z in enumerate(zs):
        for k in range(m):
            x, y, zz = P[r * m + k]; up = math.cos(2 * math.pi * k / m)
            zone = HEAD if z > .200 else MANTLE if up > .45 and -.165 < z < .105 else BODY
            info.append((TRUNK, ss(zz, .10, .285), zone, .5 + .5 * math.sin(90 * zz + 5 * math.sin(60 * x)) * math.sin(70 * y + 40 * x), .97 + .03 * N[r * m + k][1]))
    h.add(P, N, info, T)
    face(h, near, tree); wings(h, near); closed(h, near, tree); tail(h, near); legs(h, near)
    return h

# ---------- Bill and eyes ----------
def face(h, near, tree):
    m = 14 if near else 7
    # z, upper edge, lower edge, half width
    B = [[.336, .0555, .0265, .0165], [.352, .0525, .0258, .0138], [.370, .0494, .0248, .0112], [.386, .0474, .0232, .0096], [.398, .0456, .0222, .0084], [.408, .0420, .0250, .0068], [.417, .0378, .0262, .0050], [.4225, .0325, .0238, .0030], [.4245, .0268, .0222, .0010]]
    zs = np.linspace(.336, .4245, 17 if near else 8)
    rows = []
    for z in zs:
        top, low, w = curve(B, z); y, hh = (top + low) / 2, (top - low) / 2
        rows.append([(w * math.sin(a) * (1 - .22 * abs(math.cos(a))), y + hh * math.cos(a), z) for a in [2 * math.pi * j / m for j in range(m)]])
    def ink(u, v, p):
        up = math.cos(v * 2 * math.pi)
        if up < -.25 and .58 < u < .82: return (TRUNK, 1, SPOT, 0, 1)
        return (TRUNK, 1, BILL, 0, .6 if abs(up + .05) < .16 and u < .9 else 1.02 + .08 * up)
    sheet(h, rows, ink, True, out=lambda p: (p[0], p[1] - .037, 0))
    for s in (-1, 1):
        q, n, _, _ = tree.ray_cast(Vector((s * .2, .0585, .3135)), Vector((-s, 0, 0)))
        n = Vector((s * .93, .10, .30)).normalized(); e1 = n.cross(Vector((0, 1, 0))).normalized(); e2 = e1.cross(n)
        def dome(r, up, zone, c=0, rise=.6, light=1, off=(0, 0)):
            k, a0 = (10, 4) if near else (6, 3); rs = []
            for i in range(a0):
                t = i / (a0 - 1) * math.pi / 2; rs.append([tuple(q + n * (up + rise * r * math.sin(t)) + (e1 * (math.cos(a) * math.cos(t) * r + off[0]) + e2 * (math.sin(a) * math.cos(t) * r + off[1]))) for a in [2 * math.pi * j / k for j in range(k)]])
            sheet(h, rs, lambda u, v, p: (TRUNK, 1, zone, 0, light), True, out=lambda p: tuple(n))
        if near: dome(.0098, -.0030, EYE, light=1.6)       # eyelid
        dome(.0084, -.0008, RING); dome(.0052, .0021, EYE)
        if near: dome(.0014, .0050, MIRROR, light=1.7, off=(.0016 * s, .0022))

# ---------- One feather ----------
def feather(h, near, path, width, bone, paint, weight=0, flow=None, blunt=.62, tilt=0., rows=None, cols=None, tone=1., keel=.16):
    """path(t) gives a point and the way up. Narrow at the root, round at the tip, raised along the quill."""
    n = rows or (8 if near else 3); c = cols or (5 if near else 3); ts = [1 - (1 - i / n) ** 1.35 for i in range(n + 1)]; seed = rng.random(); R = []
    for t in ts:
        p, up = path(t); a, _ = path(max(0, t - .02)); b, _ = path(min(1, t + .02)); d = np.array(b) - np.array(a); d /= np.linalg.norm(d)
        side = np.cross(up, d); side /= np.linalg.norm(side); up = np.cross(d, side)
        w = width * (.5 + .5 * ss(t, 0, .3)) * math.sqrt(max(.004, 1 - ((max(0, t - blunt)) / (1.0005 - blunt)) ** 2.3))
        R.append([tuple(np.array(p) + side * w * e + up * (tilt * w * e - keel * w * e * e)) for e in np.linspace(-1, 1, c)])
    want = path(.5)[1]
    def info(u, v, p):
        i = round(u * n); zone, light = paint(ts[i]); e = abs(2 * v - 1)
        return (bone, weight, zone, seed, light * tone * (.94 + .08 * e if near else 1))
    sheet(h, R, info, out=lambda p: want)

# ---------- Open wings, stretched out flat ----------
REACH = .74
def lift(d): return .016 * math.sin(math.pi * min(d, .62) / .62)
def front(d): return .050 + .034 * ss(d, .03, WRIST) if d < WRIST else .084 - .115 * ((d - WRIST) / (REACH - WRIST)) ** 1.7
def wings(h, near):
    for s in (-1, 1):
        X = lambda d: s * (SH[0] - .012 + d)
        def straight(a, b, bow=0., lean=0.):
            a, b = np.array(a), np.array(b); u = np.array((0, 1., lean)); u /= np.linalg.norm(u)
            return lambda t: (lerp(a, b, t) + np.array((0, bow * math.sin(math.pi * t), 0)), u)
        # The arm: thick at the leading edge.
        cells, deep = (16, 6) if near else (8, 4); span = .60
        for under in (False, True):
            rs = []
            for i in range(cells + 1):
                d = span * i / cells; chord = lerp(.105, .030, ss(d, WRIST - .02, span)); th = .0185 * (1 - .75 * d / span)
                r = []
                for j in range(deep):
                    c = (j / (deep - 1)) ** 1.5; foil = th * math.sqrt(c) * (1 - .9 * c) * 2.1
                    r.append((X(d), SH[1] + lift(d) + (-.4 * foil - .002 if under else foil), front(d) - c * chord))
                rs.append(r)
            sheet(h, rs, lambda u, v, p: (WING, 0, UNDER, .5, .98) if under else (WING, 0, WCOL, .5, 1.06 - .05 * v), out=lambda p: (0, -1 if under else 1, 0))
        # Secondaries: broad and overlapping, with a white trailing edge.
        N = 14 if near else 6
        for n in range(N):
            k = (n + .5) / N; d = .004 + (WRIST + .035) * k; back = -.118 + .010 * math.sin(3 * k); y = SH[1] + lift(d) - .001
            for under in (False, True):
                feather(h, near, straight((X(d), y - (.0045 if under else 0), front(d) - .062), (X(d + .004), y - (.008 if under else .005), back), .003), (WRIST + .035) / N * 1.02, WING,
                    (lambda t: (UNDER, 1)) if under else (lambda t: (EDGE if t > .80 else WCOL, 1)), tilt=(.02 if under else .08) * s, blunt=.86, rows=5 if near else 3, cols=3, tone=1 + .01 * (n % 2), keel=.03)
        # Two rows of coverts.
        if near:
            for row, (a, b, cnt) in enumerate([(.056, .105, 15), (.032, .072, 17)]):
                for n in range(cnt):
                    k = (n + .5) / cnt; L = WRIST + .10; d = .006 + L * k; q = 1 - .45 * ss(d, WRIST - .04, .42); y = SH[1] + lift(d) + .0042 + .0040 * row
                    feather(h, near, straight((X(d), y - .0015, front(d) - a * q), (X(d + .006), y - .0018, front(d) - b * q), .002), L / cnt * .92, WING, lambda t: (WCOL, 1.07 if t > .9 else 1), tilt=.10 * s, blunt=.5, rows=4, cols=3, tone=.985 + .03 * rng.random(), keel=.08)
        # Ten long primaries, black at the end with white spots.
        N = 10 if near else 6
        for n in range(N):
            k = n / (N - 1); d = WRIST + .015 + .20 * k; tip = lerp(.350, REACH, k ** .88); z = -.119 + .030 * k ** 1.5 + .062 * k ** 4; y = SH[1] + lift(d) - .0010 * n
            def ink(t, k=k):
                if t > .97: return (MIRROR, 1)
                if k > .86 and .76 < t < .86: return (MIRROR, 1)
                return (PRIM, 1) if t > .97 - .62 * k ** 1.2 else (WCOL, 1)
            feather(h, near, straight((X(d), y, front(d) - .020), (X(tip), y - .010, z), .004), (lerp(.030, .0185, ss(k, 0, .7)) if near else .034), WING, ink, tilt=.12 * s, blunt=.66 + .08 * (1 - k), rows=11 if near else 4, cols=3, tone=.99 + .02 * (n % 2), keel=.08)

# ---------- Closed wings, lying on the body ----------
def closed(h, near, tree):
    for s in (-1, 1):
        def at(z, a, off):
            y = curve(SKIN, max(z, -.2))[0]; c = Vector((0, y, max(z, -.2))); d = Vector((s * math.sin(a), math.cos(a), 0))
            hit = tree.ray_cast(c + d * .3, -d)[0]; r = (hit - c).length if hit else .02
            r *= 1 - .55 * ss(-z, .2, .33) if z < -.2 else 1
            return np.array((s * math.sin(a) * (r + off), y + math.cos(a) * (r + off) + .020 * ss(-z, .12, .28), z))
        def swell(u, v): return .004 + .013 * math.sin(math.pi * min(1, u * 1.15 + .05)) ** .7 * math.sin(math.pi * min(1, .25 + .72 * v)) ** .8
        # u runs from the shoulder to the back, v from the spine down the side.
        def S(u, v, off=0.):
            z = .116 - .329 * u - .02 * v * (1 - u); open_ = math.sqrt(max(0, 1 - (1 - min(1, u / .24)) ** 2))
            low = lerp(1.95, 1.05, ss(u, .35, 1.0)); a0 = lerp(.95, .10, open_); a1 = lerp(1.05, low, open_)
            return at(z, lerp(a0, a1, v), swell(u, v) * (.25 + .75 * open_) + off)
        # One smooth surface with the feathers painted on: the outlines of the game turn separate ones into scales.
        R, C = (44, 26) if near else (8, 4); tones = {}
        def ink(u, v, p):
            if not near: return (CLOSED, 0, WCOL if u < .9 else PRIM, .5, .96)
            f = 1.4 + 7.6 * u ** .8; lanes = 7; best = None
            for r in (int(f) + 1, int(f), int(f) - 1):   # rows in front lie over those behind
                x = v * lanes + (.5 if r % 2 else 0); q = 2 * (x - math.floor(x)) - 1; end = r + 1 - .42 * q * q
                if f <= end: best = (r, math.floor(x), end - f, abs(q))
            r, c, left, q = best if best else (int(f), 0, .5, 0)
            tone = tones.setdefault((r, c), rng.random())
            last = u > .90
            shade_ = .955 + .045 * tone + .045 * (1 - ss(left, 0, .28)) - .05 * ss(left, .45, 1.0)
            if last: return (CLOSED, 0, EDGE, tone, .99)
            return (CLOSED, 0, WCOL, tone, shade_)
        sheet(h, [[tuple(S(i / R, j / (C - 1))) for j in range(C)] for i in range(R + 1)], ink, out=lambda p: (p[0], p[1] + .01, 0))
        # Black wing tips crossing over the tail.
        for n in range(5 if near else 2):
            a = np.array((s * (.036 - .004 * n), .058 + .0026 * n, -.165)); b = np.array((s * (.008 - .007 * n), .050 + .0030 * n, -.428 + .031 * n))
            up = np.array((s * .35, 1., 0)); up /= np.linalg.norm(up)
            feather(h, near, lambda t, a=a, b=b, up=up: (lerp(a, b, t) + np.array((0, .010 * math.sin(math.pi * t), 0)), up), .0165 if near else .024, CLOSED, lambda t: (MIRROR if t > .93 else PRIM, 1), blunt=.6, rows=9 if near else 3, cols=5 if near else 3, tone=1 + .10 * (n % 2), tilt=.1 * s)

def tail(h, near):
    N = 12 if near else 5
    order = sorted(range(N), key=lambda n: -abs(2 * n / (N - 1) - 1))
    for i, n in enumerate(order):
        k = 2 * n / (N - 1) - 1; y = .027 - .004 * abs(k)
        a, b = np.array((.014 * k, y, -.195)), np.array((.024 * k, y - .003, -.375 + .010 * k * k))
        feather(h, near, lambda t, a=a, b=b: (lerp(a, b, t), np.array((.25 * k, 1., 0)) / math.hypot(1, .25 * k)), .0165 if near else .028, TAIL, lambda t: (TCOL, 1), weight=k, blunt=.84, rows=6 if near else 3, cols=3, tone=.98 + .03 * (n % 2), keel=.05)

# ---------- Legs: three webbed toes and one behind ----------
def legs(h, near):
    m = 9 if near else 4
    for s in (-1, 1):
        x0, y0, z0 = s * HIP[0], HIP[1], HIP[2]
        T = [(-.018, .0165, .000, .017), (-.034, .0115, -.005, .0125), (-.046, .0072, -.0095, .0082), (-.052, .0046, -.0118, .0050), (-.060, .0043, -.0140, .0048), (-.067, .0056, -.0150, .0064), (-.074, .0045, -.0138, .0052), (-.095, .0036, -.0085, .0045), (-.115, .0037, -.0030, .0046), (-.124, .0050, .0005, .0060), (-.1295, .0042, .0025, .0060)]
        if not near: T = T[::2] + [T[-1]] if T[-1] != T[::2][-1] else T[::2]
        rows = [[(x0 + rx * math.sin(a), y0 + y, z0 + z + rz * math.cos(a)) for a in [2 * math.pi * j / m for j in range(m)]] for y, rx, z, rz in T]
        sheet(h, rows, lambda u, v, p: (LEG, 0, BODY if p[1] > y0 - .049 else SHANK, .5, 1 if p[1] > y0 - .049 else .92 + .1 * math.sin(p[1] * 900)), True, out=lambda p: (p[0] - x0, 0, p[2] - z0 + .008))
        root = np.array((x0, y0 - .1265, z0 + .003)); tips = []
        for a, L in ((-.50, .056), (0., .064), (.50, .056), (math.pi, .016)):
            a = a * 1. + s * .10; d = np.array((math.sin(a), 0, math.cos(a))); q = np.array((d[2], 0, -d[0])); rs = []
            for t in ([0, .22, .3, .38, .58, .66, .74, .9, 1.0, 1.10] if near else [0, .5, 1.05]):
                knob = 1 + .28 * (math.exp(-((t - .3) / .05) ** 2) + math.exp(-((t - .66) / .05) ** 2)); r = .0042 * (1 - .45 * t) * knob if t < .95 else .0018 * (1.12 - t) / .12
                c = root + d * L * t + np.array((0, -.0010 - .0016 * t + (.0022 * math.sin(math.pi * min(1, t)) if near else 0), 0)); rs.append([tuple(c + q * r * math.cos(b) + np.array((0, r * .8 * math.sin(b), 0))) for b in [2 * math.pi * j / (5 if near else 3) for j in range(5 if near else 3)]])
            sheet(h, rs, lambda u, v, p: (LEG, 0, SHANK if u < .93 else EYE, 0, .95 + .08 * math.sin(2 * math.pi * v)), True, out=lambda p, r=root: (0, p[1] - r[1] + .002, 0)); tips.append(root + d * L * .93)
        for a, b in ((tips[0], tips[1]), (tips[1], tips[2])):
            e = 6 if near else 2; rs = []
            for t in np.linspace(.12, 1, 5 if near else 2):
                rs.append([tuple(lerp(root, lerp(a, b, k), t * (1 - .20 * math.sin(math.pi * k) * t)) + np.array((0, -.0022 - .0012 * math.sin(math.pi * k), 0))) for k in np.linspace(0, 1, e + 1)])
            sheet(h, rs, lambda u, v, p: (LEG, 0, SHANK, 0, 1.03 - .13 * math.sin(math.pi * v)), out=lambda p: (0, 1, 0))

# ---------- Soft shade in the gaps, only from parts that show at the same time ----------
def shade(h, rays):
    P = np.array(h.p); N = np.array(h.n); bone = np.array([i[0] for i in h.info]); T = np.array(h.tri); tb = bone[T[:, 0]]
    dirs = [Vector((math.sqrt(1 - z * z) * math.cos(2.39996 * i), math.sqrt(1 - z * z) * math.sin(2.39996 * i), z)) for i, z in enumerate(np.linspace(1 - 1 / rays, -1 + 1 / rays, rays * 2))]
    seen = {TRUNK: (TRUNK,), WING: (WING,), CLOSED: (TRUNK, CLOSED), LEG: (TRUNK, LEG), TAIL: (TAIL,)}
    low = {TRUNK: .72, WING: .86, CLOSED: .72, LEG: .66, TAIL: .86}
    for b, others in seen.items():
        tree = BVHTree.FromPolygons([Vector(p) for p in P], [tuple(map(int, t)) for t in T[np.isin(tb, others)]])
        for v in np.where(bone == b)[0]:
            n = Vector(N[v]); o = Vector(P[v]) + n * .0012; hit = tot = 0
            for d in dirs:
                c = d.dot(n)
                if c < .08: continue
                tot += c; q = tree.ray_cast(o, d, .07)
                if q[0] is not None: hit += c * (1 - q[3] / .07)
            i = h.info[v]; h.info[v] = i[:4] + (i[4] * lerp(1, low[b], min(1, 1.5 * hit / tot)),)
body = sculpt(); out = {}
for name, near in (('near', True), ('far', False)):
    h = bird(near, body); shade(h, 24 if near else 12)
    out[name] = dict(p=[round(float(c), 5) for p in h.p for c in p], n=[round(float(c), 3) for n in h.n for c in n], i=[[int(a), round(float(w), 3), int(z), round(float(r), 3), round(float(l), 3)] for a, w, z, r, l in h.info], t=[int(k) for t in h.tri for k in t])
    print(name, len(h.p), 'corners', len(h.tri), 'triangles')
# Both versions, one after the other: number of corners and of indices (uint32), then the lists, each padded to 4 bytes.
blob = b''
for name in ('near', 'far'):
    d = out[name]; P = np.array(d['p']).reshape(-1, 3); N = np.array(d['n']).reshape(-1, 3); I = np.array(d['i'])
    n = len(P); pad = lambda b: b + b'\0' * (-len(b) % 4)
    blob += np.array([n, len(d['t'])], '<u4').tobytes()
    blob += pad(np.round(P * 32767).astype('<i2').tobytes())                                  # positions
    blob += pad(np.array(d['t'], '<u2').tobytes())                                            # triangles
    blob += np.c_[np.round(N * 127), np.round(np.minimum(I[:, 4], 2) * 63)].astype('i1').tobytes()  # normal, light
    blob += np.c_[I[:, 0] , np.round(I[:, 1] * 100), I[:, 2], np.round(I[:, 3] * 100)].astype('i1').tobytes() # joint, how far it follows, colour, mottling
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gull.bin'), 'wb') as f: f.write(blob)
print('gull.bin', len(blob), 'bytes')
