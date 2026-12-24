"""Sculpts the cats in Blender and writes cat.bin beside this file:
    Blender -b -P src/cats/cat.py
x goes sideways, y up and z towards the nose, as in the game. The soles or the belly lie at 0."""
import bpy, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

BODY, HEAD, TAIL, LEG = 0, 1, 2, 3          # LEG + 0..3: left front, right front, left hind, right hind
FUR, EAR, NOSE, EYE, LID = range(5)
FINE, COARSE = 2600, 620                     # triangles of the body, close by and far away

def lerp(a, b, t): return a + (b - a) * t
def ss(x, a, b):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
V = lambda *p: np.array(p, float)

# ---------- Clay: balls and tapered rolls, melted into one skin ----------
def balls(a, b, ra, rb):
    n = max(2, int(np.linalg.norm(b - a) / (.32 * min(ra, rb))) + 1)
    return [(lerp(a, b, t), (lerp(ra, rb, t),) * 3) for t in np.linspace(0, 1, n)]
def roll(points):
    out = []
    for (p, r), (q, s) in zip(points, points[1:]): out += balls(V(*p), V(*q), r, s)
    return out
def ball(p, *r): return [(V(*p), r if len(r) == 3 else r * 3)]

def melt(parts, voxel=.0062, smooth=9):
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
    verts, faces = [], []
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1); proto = bpy.context.object
    pv = np.array([v.co[:] for v in proto.data.vertices]); pf = np.array([f.vertices[:] for f in proto.data.polygons])
    for c, r, *way in parts:
        ball_ = pv * np.array(r); faces += (pf + len(verts)).tolist(); verts += ((ball_ @ way[0].T if way else ball_) + c).tolist()
    bpy.data.objects.remove(proto)
    mesh = bpy.data.meshes.new('clay'); mesh.from_pydata(verts, [], faces)
    o = bpy.data.objects.new('clay', mesh); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth
    return o
def skin(o, triangles):
    for m in [m for m in o.modifiers if m.name.startswith('d')]: o.modifiers.remove(m)
    n = len(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons) * 2
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, triangles / n); m.use_collapse_triangulate = True
    d = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; d.calc_loop_triangles()
    return np.array([v.co[:] for v in d.vertices]), np.array([v.normal[:] for v in d.vertices]), np.array([t.vertices[:] for t in d.loop_triangles])

class Shape:
    def __init__(s): s.p, s.n, s.part, s.fur, s.tri = [], [], [], [], []
    def add(s, P, N, part, fur, tri):
        o = len(s.p); s.p += [tuple(p) for p in P]; s.n += [tuple(n) for n in N]; s.part += part; s.fur += fur
        s.tri += [tuple(int(o + i) for i in t) for t in tri]

# ---------- The head, with its own axes: 0 between the ears and the throat, +z the nose ----------
def head_clay(at, turn):
    f = lambda p: at + turn @ V(*p)
    out = []
    for p, r in [((0, .004, 0), (.050, .043, .046)), ((0, -.012, .032), (.029, .021, .024)), ((.013, -.016, .043), (.0155, .0125, .0125)), ((-.013, -.016, .043), (.0155, .0125, .0125)), ((0, -.027, .034), (.014, .009, .013)), ((.027, -.008, .016), (.023, .023, .022)), ((-.027, -.008, .016), (.023, .023, .022))]:
        out.append((f(p), r, turn))
    return out
def features(h, at, turn, near, closed):
    f = lambda p: at + turn @ V(*p)
    part = lambda zone: (HEAD, 1, zone, 1)
    for s in (-1, 1):
        # Ears: a hollow leaf, fur outside and pink inside.
        base = V(s * .029, .030, -.004); tip = V(s * .046, .083, -.001)
        side = V(.020, -s * .008, 0.); m = 7 if near else 4
        for inner in (0, 1):
            P, part_, fur, tri = [], [], [], []
            k = .74 if inner else 1; rows = 5 if near else 3
            for i in range(rows):
                t = i / (rows - 1)
                for j in range(m):
                    u = 2 * j / (m - 1) - 1; wide = (1 - t ** 1.35) * k
                    p = lerp(base, tip, t * (.93 if inner else 1)) + side * u * wide + V(0, 0, (-.014 * (1 - u * u) + .006) * (1 - .8 * t) + (.0032 if inner else 0))
                    P.append(f(p)); part_.append(part(EAR if inner else FUR)); fur.append((0, .35 * t, .5 + .5 * s))
            for i in range(rows - 1):
                for j in range(m - 1):
                    a = i * m + j; tri += [(a, a + 1, a + m), (a + 1, a + m + 1, a + m)]
            n = turn @ V(s * .25, .25, .93 if inner else -.93); h.add(P, [n] * len(P), part_, fur, tri)
        # Eyes: almonds that follow the face. Asleep, only a line is left.
        e = V(s * .0215, .0065, .0415); out = V(s * .42, .16, .9); out /= np.linalg.norm(out)
        a = np.cross(V(0, 1, 0), out); a /= np.linalg.norm(a); b = np.cross(out, a)
        a, b = a * math.cos(.22 * s) + b * math.sin(.22 * s), b * math.cos(.22 * s) - a * math.sin(.22 * s)
        k = 12 if near else 6
        if closed:
            P, tri = [], []
            for j in range(k):
                u = 2 * j / (k - 1) - 1
                for w in (-1, 1): P.append(f(e + a * u * .0115 + b * (-.0045 * (1 - u * u) + w * .0016 * (1 - .6 * abs(u))) + out * (.0035 - .004 * u * u)))
            for j in range(k - 1): a0 = 2 * j; tri += [(a0, a0 + 2, a0 + 1), (a0 + 1, a0 + 2, a0 + 3)]
            h.add(P, [turn @ out] * len(P), [part(LID)] * len(P), [(0, 0, 0)] * len(P), tri)
        else:
            for zone, w, t, lift in ((EYE, .0118, .0098, .0022), (LID, .0040, .0086, .0034)):
                P = [f(e + out * (lift + .0022))] + [f(e + a * w * math.cos(q) + b * t * math.sin(q) + out * (lift - .001)) for q in np.linspace(0, 2 * math.pi, k, endpoint=False)]
                h.add(P, [turn @ out] * len(P), [part(zone)] * len(P), [(0, 0, 0)] * len(P), [(0, 1 + j, 1 + (j + 1) % k) for j in range(k)])
    P = [f(V(x, y, z)) for x, y, z in ((0, -.0125, .0590), (.0068, -.0062, .0545), (0, -.0050, .0550), (-.0068, -.0062, .0545))]
    h.add(P, [turn @ V(0, .2, 1)] * 4, [part(NOSE)] * 4, [(0, 0, 0)] * 4, [(0, 1, 2), (0, 2, 3)])

# ---------- A tail through points, with a joint of its own ----------
def tail(h, points, near, r0=.017, r1=.011):
    n = 15 if near else 7; m = 8 if near else 5; Q = [V(*p) for p in points]
    def at(t):
        x = t * (len(Q) - 1); i = min(len(Q) - 2, int(x)); u = x - i; a, b, c, d = Q[max(0, i - 1)], Q[i], Q[i + 1], Q[min(len(Q) - 1, i + 2)]
        return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * (b - c) + d - a) * u ** 3)
    P, N, part, fur, tri = [], [], [], [], []; side = None
    for i in range(n):
        t = i / (n - 1); c = at(t); d = at(min(1, t + .02)) - at(max(0, t - .02)); d /= np.linalg.norm(d)
        if side is None: side = np.cross(d, V(0, 1, 0) if abs(d[1]) < .85 else V(1, 0, 0))
        side = side - d * side.dot(d); side /= np.linalg.norm(side); a = side; b = np.cross(a, d)      # carried along, so it never flips
        r = lerp(r0, r1, t) * (1 if t < .86 else math.sqrt(max(.02, 1 - ((t - .86) / .14) ** 2)))
        for j in range(m):
            q = 2 * math.pi * j / m; o = a * math.cos(q) + b * math.sin(q); P.append(c + o * r); N.append(o)
            part.append((TAIL, t, FUR, .92 + .08 * o[1])); fur.append((ss(t, .86, .92) , .5 + .5 * math.sin(t * 34), noise.noise(Vector(c * 9)) * .5 + .5))
    for i in range(n - 1):
        for j in range(m): a = i * m + j; b = i * m + (j + 1) % m; tri += [(a, a + m, b), (b, a + m, b + m)]
    h.add(P, N, part, fur, tri)

def turned(yaw, pitch, tilt=0): return np.array((Matrix.Rotation(yaw, 3, 'Y') @ Matrix.Rotation(pitch, 3, 'X') @ Matrix.Rotation(tilt, 3, 'Z')))
def leg(points): return roll(points)

# ---------- Four ways to be a cat ----------
def curl():
    R = .088; ring = []
    for t in np.linspace(0, 1, 22):
        a = lerp(-.35, 4.55, t); r = lerp(.050, .066, math.sin(math.pi * min(1, t * 1.05)) ** .8) if t < .8 else lerp(.064, .052, (t - .8) / .2)
        ring += ball((R * math.sin(a), r * .92, R * math.cos(a)), r, r * .93, r)
    a = -.62; head = V(R * 1.02 * math.sin(a), .050, R * 1.10 * math.cos(a)); face = turned(-1.95, .22, .30)
    paws = roll([((-.02, .022, .02), .021), ((.03, .020, .045), .018)])
    tail_ = [(R * math.sin(q) * k, y, R * math.cos(q) * k) for q, k, y in ((4.3, 1.0, .055), (4.75, 1.50, .026), (5.3, 1.66, .018), (5.95, 1.60, .018), (6.5, 1.50, .018), (7.0, 1.50, .018))]
    return dict(clay=ring + paws, head=head, turn=face, tail=tail_, closed=True, fold=[])
def loaf():
    clay = roll([((0, .068, -.105), .062), ((0, .078, -.04), .067), ((0, .078, .035), .060), ((0, .088, .082), .045), ((0, .118, .104), .037)])
    for s in (-1, 1): clay += ball((s * .038, .048, -.092), .040, .046, .060) + roll([((s * .032, .022, .060), .023), ((s * .024, .019, .118), .0185), ((s * .010, .018, .134), .0165)])
    return dict(clay=clay, head=V(0, .152, .122), turn=turned(.10, .10), tail=[(.02, .045, -.150), (.075, .022, -.165), (.104, .018, -.105), (.108, .018, -.03), (.100, .018, .035), (.082, .018, .080)], closed=True, fold=[])
def sit():
    clay = roll([((0, .062, -.062), .060), ((0, .098, -.045), .061), ((0, .150, -.008), .051), ((0, .192, .022), .042), ((0, .222, .034), .035)])
    for s in (-1, 1):
        clay += ball((s * .044, .048, -.040), .034, .048, .056) + roll([((s * .050, .018, -.02), .019), ((s * .050, .015, .032), .0155)])
        clay += roll([((s * .026, .145, .020), .027), ((s * .025, .085, .040), .0185), ((s * .024, .030, .046), .0145), ((s * .024, .014, .054), .0165)])
    return dict(clay=clay, head=V(0, .262, .052), turn=turned(0, .02), tail=[(0, .030, -.112), (.060, .020, -.118), (.104, .018, -.070), (.108, .018, -.005), (.086, .018, .050), (.046, .018, .076)], closed=False, fold=[])
def walk():
    clay = roll([((0, .178, -.125), .050), ((0, .176, -.06), .051), ((0, .172, .02), .052), ((0, .180, .085), .048), ((0, .205, .125), .037), ((0, .226, .150), .033)])
    hips = []
    for s in (-1, 1):
        clay += ball((s * .025, .150, .085), .025, .040, .034) + roll([((s * .026, .130, .084), .0205), ((s * .026, .070, .080), .0145), ((s * .026, .022, .082), .0125), ((s * .026, .013, .092), .0150)])
        clay += ball((s * .028, .150, -.120), .028, .045, .040) + roll([((s * .030, .120, -.112), .0240), ((s * .030, .078, -.142), .0145), ((s * .030, .024, -.134), .0120), ((s * .030, .013, -.122), .0150)])
    for z in (.085, -.120):
        for s in (-1, 1): hips.append((V(s * .028, .155, z), z))
    return dict(clay=clay, head=V(0, .246, .182), turn=turned(0, .06), tail=[(0, .198, -.165), (0, .232, -.205), (0, .290, -.222), (0, .345, -.212), (0, .378, -.182)], closed=False, fold=hips)

def coat(p, n, part, head, turn, name):
    """How white, how striped and how patched the fur is at a point."""
    q = turn.T @ (p - head); on = part[0] == HEAD
    stripes = 0; white = 0
    if on and part[1] > .5:
        white = max(ss(q[2], .030, .044) * ss(q[1], .004, -.010), ss(-q[1], .018, .030)); white = max(white, ss(q[2], .02, .035) * ss(.006 - abs(q[0]), 0, .004) * ss(q[1], .045, .01))
        stripes = ss(q[1], .018, .030) * (.5 + .5 * math.cos(q[0] * 420)) + ss(abs(q[0]), .036, .044) * (.5 + .5 * math.cos(q[1] * 380)) * .8
    else:
        if name in ('sit', 'walk', 'loaf'):
            front = ss(n[2], .15, .7) * ss(p[2], .01, .04) * ss(.045 - abs(p[0]), 0, .02) if name != 'walk' else ss(-n[1], .35, .8) * ss(p[1], .09, .12)
            paw = ss(-p[1], -.040, -.026) if name != 'loaf' else ss(p[2], .10, .12) * ss(-p[1], -.045, -.03)
            white = max(front, paw)
        along = p[2] if name in ('loaf', 'walk') else (p[1] - p[2] * .6 if name == 'sit' else math.atan2(p[0], p[2]) * .09)
        wave = along * 175 + 2.2 * noise.noise(Vector(p * 22)); stripes = ss(math.cos(wave), .1, .75) * ss(n[1] + .75 * abs(n[0]), .0, .55)
    patch = noise.noise(Vector((p + V(3.1, 1.7, 4.2)) * 11.5)) * .9 + .5
    return (min(1, max(0, white)), min(1, max(0, stripes)), min(1, max(0, patch)))

def shade(h, rays=22):
    P, N, T = np.array(h.p), np.array(h.n), h.tri; tree = BVHTree.FromPolygons([Vector(p) for p in P], T)
    dirs = [Vector((math.sqrt(1 - z * z) * math.cos(2.39996 * i), math.sqrt(1 - z * z) * math.sin(2.39996 * i), z)) for i, z in enumerate(np.linspace(1 - 1 / rays, -1 + 1 / rays, rays * 2))]
    for v in range(len(P)):
        n = Vector(N[v]); hit = tot = 0
        if h.part[v][2] != FUR: continue
        for d in dirs:
            c = d.dot(n)
            if c < .08: continue
            tot += c; q = tree.ray_cast(Vector(P[v]) + n * .002, d, .09)
            if q[0] is not None: hit += c * (1 - q[3] / .09)
        a = h.part[v]; h.part[v] = a[:3] + (a[3] * lerp(1, .55, min(1, 1.3 * hit / max(tot, 1e-6))),)

blob = b''; pad = lambda b: b + b'\0' * (-len(b) % 4); report = []
for name, pose in (('curl', curl()), ('loaf', loaf()), ('sit', sit()), ('walk', walk())):
    head, turn = pose['head'], pose['turn']
    body = pose['clay']; o = melt(body + head_clay(head, turn))
    for near in (True, False):
        P, N, T = skin(o, FINE if near else COARSE); h = Shape(); part, fur = [], []
        P[:, 1] = np.maximum(P[:, 1], 0)
        for p, n in zip(P, N):
            q = turn.T @ (p - head); d = math.sqrt((q[0] / .052) ** 2 + ((q[1] + .002) / .046) ** 2 + ((q[2] - .012) / .056) ** 2)
            w = ss(1.75 - d, 0, .7); b = (HEAD, w) if w > 0 else (BODY, 0)
            for k, (hip, z) in enumerate(pose['fold']):
                if p[0] * hip[0] > 0 and abs(p[2] - (z - .008)) < .062 and p[1] < .150: b = (LEG + k, ss(.150 - p[1], 0, .05))
            a = b + (FUR, .84 + .16 * ss(n[1], -.8, .5)); part.append(a); fur.append(coat(p, n, a, head, turn, name))
        h.add(P, N, part, fur, T); features(h, head, turn, near, pose['closed']); tail(h, pose['tail'], near)
        # Triangles face the way their corners do.
        A = np.array(h.p); M = np.array(h.n); t = np.array(h.tri); g = np.cross(A[t[:, 1]] - A[t[:, 0]], A[t[:, 2]] - A[t[:, 0]]); bad = (g * M[t[:, 0]]).sum(1) < 0; t[bad] = t[bad][:, ::-1]; h.tri = [tuple(map(int, x)) for x in t]
        shade(h); I = np.array(h.part); F = np.array(h.fur); n = len(A)
        blob += np.array([n, 3 * len(t)], '<u4').tobytes() + pad(np.round(A * 32767).astype('<i2').tobytes()) + pad(np.array(h.tri, '<u2').tobytes())
        blob += np.c_[np.round(M / np.linalg.norm(M, axis=1)[:, None] * 127), np.round(I[:, 3] * 100)].astype('i1').tobytes()      # normal, light
        blob += np.c_[I[:, 0], np.round(I[:, 1] * 100), I[:, 2], np.zeros(n)].astype('i1').tobytes()                               # joint, how far it follows, zone
        blob += np.c_[np.round(F * 100), np.zeros(n)].astype('i1').tobytes()                                                      # white, stripes, patches
        report.append(f'{name} {"near" if near else "far"}: {n} corners, {len(t)} triangles')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cat.bin'), 'wb') as f: f.write(blob)
print('\n'.join(report)); print('cat.bin', len(blob), 'bytes')
