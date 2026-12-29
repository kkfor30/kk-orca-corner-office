"""One figure: collects pieces, bones, eyelids and paint, then writes them out for the office."""
import json, math, time
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from .clay import *

# Roughness, metal, glow. Above .762 the office adds a soft velvet rim and a fine grain.
FINISH = dict(fur=(.86, 0, 0), cloth=(.84, 0, 0), clay=(.8, 0, 0), rubber=(.74, 0, 0), wood=(.7, 0, 0), skin=(.55, 0, 0),
              satin=(.4, .02, 0), gloss=(.22, .04, 0), metal=(.27, .72, 0), glass=(.13, .05, .02), visor=(.13, .05, -.07), glow=(.3, 0, .55))
PARENTS = dict(Hat='Face', Crown='Face', EarL='Face', EarR='Face', Hull=None)


def finish(m): return FINISH[m] if isinstance(m, str) else tuple(m)


def thin(p, quads, tris):
    me = bpy.data.meshes.new('t'); me.from_pydata(p.tolist(), [], quads.tolist()); me.update()
    ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob)
    if len(quads) * 2 > tris:
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / (len(quads) * 2); m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); out = ev.to_mesh(); out.calc_loop_triangles()
    P = np.empty((len(out.vertices), 3), F); out.vertices.foreach_get('co', P.ravel())
    T = np.empty((len(out.loop_triangles), 3), np.int32); out.loop_triangles.foreach_get('vertices', T.ravel())
    ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return P, T


class Figure:
    """kind is 'lead' or 'helper'. detail scales every triangle budget. unit: how much bigger than real this is being modelled."""
    def __init__(s, kind='lead', detail=1., unit=1.):
        s.unit = unit; s.kind = kind; s.detail = detail; s.v, s.n, s.c, s.s, s.l, s.t, s.b = [], [], [], [], [], [], []
        s.count = 0; s.thin = []; s.bones = {}; s.at = 'Hull'; s.log = []; s.sockets = []; s.shape = {}

    # ---- bones
    def bone(s, name, at, parent='Hull'):
        """Add a joint and work on it. The office turns these names: see references/recipes.md."""
        if name not in s.bones: s.bones[name] = (tuple(float(v) for v in at), None if name == 'Hull' else parent)
        s.at = name; return s
    def use(s, name):
        if name not in s.bones: raise KeyError(f'no bone {name} yet, make it with f.bone({name!r}, (x, y, z))')
        s.at = name; return s

    # ---- raw triangles
    def add(s, p, n, t, color, coat='fur', bone=None, lids=None, tag='', shade=True):
        p = np.asarray(p, F).reshape(-1, 3); k = len(p); n = np.asarray(n, F); n = n / np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]
        t = np.asarray(t, np.int64).reshape(-1, 3); e = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        t = t[np.linalg.norm(e, axis=1) > 1e-10]; e = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        bad = (e * n[t].sum(1)).sum(1) < 0; t = t.copy(); t[bad] = t[bad][:, ::-1]
        if isinstance(color, str): color = rgb(color)
        name = bone or s.at
        if name not in s.bones: raise KeyError(f'no bone {name} yet')
        ids = np.arange(s.count, s.count + k)
        s.v.append(p); s.n.append(n); s.t.append(t + s.count); s.b.append(np.full(k, list(s.bones).index(name)))
        s.c.append(to_linear(np.broadcast_to(np.asarray(color, F), (k, 3)))); s.s.append(np.broadcast_to(np.asarray(coat if not isinstance(coat, str) else finish(coat), F), (k, 3)).copy())
        s.l.append(np.zeros((k, 3), F) if lids is None else np.asarray(lids, F)); s.count += k; s.thin.append(np.full(len(t), not shade))      # painted-on things cast no shade
        if tag: s.log.append((tag, len(t)))
        return ids

    # ---- soft pieces
    def clay(s, shape, paint, coat='fur', zones=(), bone=None, tag='', tris=None, h=None):
        """Mesh a field and paint it.
        paint: a hex (gets a soft top light by itself), or a function paint(p, n) -> rgb 0..1, e.g. fade(...).
        zones: [(field, paint), ...] areas inside the field get another colour with a clean edge. Later ones win.
               A third entry in a zone changes the coat there."""
        size, u = shape.size, s.unit; h = h or float(np.clip(min(size.max() / 72, shape.fine * .30), max(.0036 * u, size.max() / 260), .0115 * u))
        p, q = nets(shape, shape.lo, shape.hi, h); p = settle(shape, p, 1)
        a = np.linalg.norm(np.cross(p[q[:, 1]] - p[q[:, 0]], p[q[:, 2]] - p[q[:, 0]]), axis=1).sum() / u ** 2
        tris = tris or int(np.clip((a * 1900 + 330 * a ** .5) * s.detail * (1.25 if s.kind == 'helper' else 1), 120, 6500))
        P, T = thin(p, q, tris); P = settle(shape, P, 2, .004 * u)
        label = np.zeros(len(T), int)
        for i, z in enumerate(zones):
            P, T, old = refine(P, T, z[0], float(np.clip(z[0].fine * .5, .011 * u, .024 * u)), .0022 * u); P = settle(shape, P, 1, .004 * u); label = label[old]
            n = len(P); P, T, side, old = split(P, T, z[0]); label = label[old]; label[~side] = i + 1
            if len(P) > n: P[n:] = settle(shape, P[n:], 1, .004 * u)
        flat = T.reshape(-1); keys = flat * (len(zones) + 1) + np.repeat(label, 3)
        u, inv = np.unique(keys, return_inverse=True); vid = u // (len(zones) + 1); lab = u % (len(zones) + 1)
        P = P[vid]; T = inv.reshape(-1, 3); N = gradient(shape, P)
        col = np.zeros((len(P), 3), F); fin = np.zeros((len(P), 3), F)
        for i, z in enumerate([(None, paint, coat), *[(*z, coat)[:3] if len(z) == 2 else z for z in zones]]):
            m = lab == i
            if not m.any(): continue
            brush = soft(z[1]) if isinstance(z[1], str) else z[1]
            col[m] = brush(P[m], N[m]); fin[m] = finish(z[2])
        s.add(P, N, T, col, fin, bone, tag=tag or 'clay'); return shape

    # ---- turned pieces
    def lathe(s, profile, at, axis=(0, 1, 0), color='c9a35b', coat='metal', seg=32, squash=(1, 1), bone=None, crease=42, shade=True):
        """Spin [(radius, height), ...] around an axis, from bottom to top: buttons, bells, lids, wheels.
        color may be a list with one entry per segment, each a hex or a paint such as fade(...)."""
        at = np.asarray(at, float); M = facing(axis); M = np.stack([M[:, 0], M[:, 2], M[:, 1]], 1); pr = [np.array(v, float) for v in profile]; k = len(pr) - 1
        cols = color if isinstance(color, (list, tuple)) else [color] * k; coats = coat if isinstance(coat, list) else [coat] * k
        dirs = [unit((b[1] - a[1], -(b[0] - a[0]))) for a, b in zip(pr, pr[1:])]; th = np.arange(seg) * 2 * pi / seg
        P, N, T, C, S = [], [], [], [], []; base = 0; prev = None
        def row(i, nn, m):
            nonlocal base
            P.append(at + np.stack([pr[i][0] * np.cos(th) * squash[0], np.full(seg, pr[i][1]), pr[i][0] * np.sin(th) * squash[1]], 1) @ M.T)
            N.append(np.stack([nn[0] * np.cos(th) / squash[0], np.full(seg, nn[1]), nn[0] * np.sin(th) / squash[1]], 1) @ M.T)
            C.append(cols[m](P[-1].astype(F), N[-1].astype(F)) if callable(cols[m]) else np.tile(rgb(cols[m]), (seg, 1))); S.append(np.tile(np.array(finish(coats[m]), F), (seg, 1))); base += seg; return base - seg
        same = lambda i, j: cols[i] == cols[j] and coats[i] == coats[j] and dirs[i] @ dirs[j] > math.cos(math.radians(crease))
        for i in range(k):
            a = prev if i and same(i - 1, i) else row(i, dirs[i], i)
            b = row(i + 1, unit(dirs[i] + dirs[i + 1]) if i + 1 < k and same(i, i + 1) else dirs[i], i)
            for j in range(seg):
                l = (j + 1) % seg; T += [(a + j, a + l, b + l), (a + j, b + l, b + j)]
            prev = b
        return s.add(np.concatenate(P), np.concatenate(N), T, np.concatenate(C), np.concatenate(S), bone, shade=shade)
    def bead(s, at, r, color, coat='gloss', axis=(0, 0, 1), rise=.6, bone=None, squash=(1, 1), seg=14, shade=True):
        """A small dome: buttons, rivets, berries, pollen, pearls."""
        a = [(r * math.cos(t), rise * r * math.sin(t)) for t in np.linspace(0, pi / 2, 5)]
        return s.lathe([(r * .9, -r * .25), *a], at, axis, color, coat, seg, squash, bone, 80, shade)
    def wire(s, pts, r, color, coat='satin', n=18, sides=7, raw=False, closed=False, bone=None, shade=True):
        """A thin round line through points. r may be a list of radii along the way."""
        C = np.asarray(pts, float) if raw else curve(pts, n); n = len(C); R = profile_of(r, n); D = np.gradient(C, axis=0)
        if closed: D[0] = D[-1] = C[1] - C[-2]
        D /= np.maximum(1e-9, np.linalg.norm(D, axis=1))[:, None]; o = np.array([0, 0, 1.] if abs(D[:, 2]).mean() < .7 else [0, 1., 0])
        P, N, T = [], [], []
        for i in range(n):
            v = unit(o - D[i] * (o @ D[i])); u = np.cross(D[i], v)
            for j in range(sides):
                a = 2 * pi * j / sides; e = u * math.cos(a) + v * math.sin(a); P.append(C[i] + e * R[i]); N.append(e)
            if i:
                for j in range(sides):
                    a, b = (i - 1) * sides + j, (i - 1) * sides + (j + 1) % sides; T += [(a, b, b + sides), (a, b + sides, a + sides)]
        if not closed:
            for i, sg in ((0, -1), (n - 1, 1)):
                P.append(C[i] + D[i] * sg * R[i] * .6); N.append(D[i] * sg); T += [(len(P) - 1, i * sides + j, i * sides + (j + 1) % sides) for j in range(sides)]
        return s.add(P, N, T, color, coat, bone, shade=shade)
    def line(s, on, pts, r, color, coat='satin', side=(0, 0, 1), lift=.0, n=18, bone=None, sides=6):
        """A fine line that hugs a surface: mouths, whisker roots, stitches."""
        q = land(on, curve(pts, n), side) + unit(side).astype(F) * lift
        return s.wire(q, r, color, coat, raw=True, sides=sides, bone=bone, shade=False)

    def ribbon(s, pts, width, color, coat='cloth', across=(0, 1, 0), thick=.012, n=40, rows=(0, .5, 1), hole=None, bone=None):
        """A flat band along points: streamers, straps, film, banners. across is the direction of its width.
        width may be a list. color may be a function(i, row) -> hex. hole(i, row) -> True leaves a cell open."""
        C = curve(pts, n + 1); W = profile(width, np.linspace(0, 1, n + 1)); D = np.gradient(C, axis=0); D /= np.linalg.norm(D, axis=1)[:, None]
        A = np.array([unit(np.asarray(across, float) - d * (d @ np.asarray(across, float))) for d in D]); N0 = np.cross(A, D); rows = np.asarray(rows, float); m = len(rows) - 1
        at = lambda i, r, z: C[i] + A[i] * (rows[r] - .5) * W[i] + N0[i] * z * thick / 2; open_ = lambda i, r: not (0 <= i < n and 0 <= r < m) or bool(hole and hole(i, r)); P, N, T, K = [], [], [], []
        def quad(a, ns, h): b = len(P); P.extend(a); N.extend(ns); K.extend([rgb(h)] * 4); T.extend([(b, b + 1, b + 2), (b, b + 2, b + 3)])
        for i in range(n):
            for r in range(m):
                if open_(i, r): continue
                h = color(i, r) if callable(color) else color
                for z in (1, -1): quad([at(i, r, z), at(i + 1, r, z), at(i + 1, r + 1, z), at(i, r + 1, z)], [N0[i] * z, N0[i + 1] * z, N0[i + 1] * z, N0[i] * z], h)
                if open_(i, r - 1): quad([at(i, r, 1), at(i + 1, r, 1), at(i + 1, r, -1), at(i, r, -1)], [-A[i], -A[i + 1]] * 2, h)
                if open_(i, r + 1): quad([at(i, r + 1, 1), at(i + 1, r + 1, 1), at(i + 1, r + 1, -1), at(i, r + 1, -1)], [A[i], A[i + 1]] * 2, h)
                if open_(i - 1, r): quad([at(i, r, 1), at(i, r + 1, 1), at(i, r + 1, -1), at(i, r, -1)], [-D[i]] * 4, h)
                if open_(i + 1, r): quad([at(i + 1, r, 1), at(i + 1, r + 1, 1), at(i + 1, r + 1, -1), at(i + 1, r, -1)], [D[i + 1]] * 4, h)
        return s.add(P, N, T, np.array(K), coat, bone, tag='ribbon')

    # ---- things laid on a surface
    def pad(s, on, at, w, h, color, coat='skin', side=(0, 0, 1), dome=.006, lift=.002, tilt=0., rings=((0, 1, 3),), edge=None, seg=30, bone=None, lids=None, shape=None):
        """An oval laid on a surface: cheeks, spots, soles, eyes. at is any point near it, side is where you look from.
        color may be a function(t, angle, x, y) -> rgb, t runs 0..1 from the middle to the rim."""
        M = facing(side); at = np.asarray(at, F); th = np.arange(seg) * 2 * pi / seg; ca, sa = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
        shape = shape or (lambda a: (np.cos(a), np.sin(a))); ox, oy = shape(th); P, C, S, L, Q, T = [], [], [], [], [], []; base = 0
        for i, (t0, t1, steps, *own) in enumerate(rings):
            paint, fin = (own + [color, coat][len(own):])[:2]
            for j in range(steps + 1):
                t = t0 + (t1 - t0) * j / steps; x, y = ox * t * w, oy * t * h; q = np.stack([x * ca - y * sa, x * sa + y * ca], 1)
                p = land(on, at + q @ M[:, :2].T.astype(F), side) + (lift + dome * (1 - t * t)) * M[:, 2].astype(F)
                P.append(p); Q.append(np.stack([x / w, y / h], 1)); C.append(np.broadcast_to(rgb(paint) if isinstance(paint, str) else paint(t, th, x / w, y / h), (seg, 3))); S.append(np.tile(np.array(finish(fin), F), (seg, 1)))
                if j:
                    for k in range(seg):
                        l = (k + 1) % seg; T += [(base - seg + k, base - seg + l, base + l), (base - seg + k, base + l, base + k)]
                base += seg
        P = np.concatenate(P); Q = np.concatenate(Q); N = gradient(on, P, .01) + (Q[:, :1] * ca - Q[:, 1:] * sa) * M[:, 0] * min(.6, 40 * dome) + (Q[:, :1] * sa + Q[:, 1:] * ca) * M[:, 1] * min(.6, 40 * dome)
        return s.add(P, N, T, np.concatenate(C), np.concatenate(S), bone, lids=lids(P) if lids else None, shade=False)

    # ---- finishing
    def light(s, P, N, T, rays=44, reach=.27):
        reach = reach * s.unit
        """Baked ambient light: how much of the sky each vertex sees nearby."""
        tree = BVHTree.FromPolygons(P.tolist(), T.tolist()); k = np.arange(rays); u = (k + .5) / rays; a = k * 2.39996323
        ring = np.stack([np.cos(a) * np.sqrt(u), np.sin(a) * np.sqrt(u), np.sqrt(1 - u)], 1)
        up = np.where((np.abs(N[:, 1]) > .92)[:, None], [1., 0, 0], [0, 1., 0]); r = np.cross(up, N); r /= np.linalg.norm(r, axis=1)[:, None]; q = np.cross(N, r)
        out = np.empty(len(P)); cast = tree.ray_cast
        for i in range(len(P)):
            o = (P[i] + N[i] * .0016).tolist(); D = (ring[:, :1] * r[i] + ring[:, 1:2] * q[i] + ring[:, 2:] * N[i]).tolist(); sky = 0.
            for d in D:
                hit = cast(o, d, reach)[3]; sky += 1 if hit is None else math.sqrt(hit / reach)
            out[i] = sky / rays
        return out
    def write(s, path, drop=True, slot=None, weights=None):
        """weights: (names per point, share per point), both four wide, for skin that bends between two joints."""
        t0 = time.time()
        for name, at in dict(Hull=(0, .36, 0), PawL=(.24, .5, .04), PawR=(-.24, .5, .04)).items():
            if name not in s.bones: s.bones[name] = (at, None if name == 'Hull' else 'Hull')
        P, N, T = np.concatenate(s.v), np.concatenate(s.n), np.concatenate(s.t); C, S, L, B = (np.concatenate(x) for x in (s.c, s.s, s.l, s.b))
        a = s.light(P, N, T[~np.concatenate(s.thin)])
        for c, r, d in s.sockets:       # skin under an eye must not look bruised when it blinks
            a = np.maximum(a, np.where(L[:, 2] > .5, 1, .9 * np.clip(1.6 - np.linalg.norm(P - np.asarray(c, F), axis=1) / r, 0, 1)))
        # shade by deepening the pigment instead of greying it
        k = np.clip(.40 + .67 * a, 0, 1.04)[:, None]; glow = S[:, 2:] > .15
        C = np.where(glow, C, np.clip(np.power(np.maximum(C, 1e-4), 1 + .22 * (1 - np.minimum(k, 1))) * k, 0, 1))
        low = P[:, 1].min() if drop else 0.; P[:, 1] -= low; L[:, 0] -= np.where(L[:, 2] > .5, low, 0); order = list(s.bones); bones = []
        for name in order:
            at, parent = s.bones[name]; bones.append(dict(name=name, parent=order.index(parent) if parent else -1, at=[at[0], at[1] - float(low), at[2]]))
        arrays = dict(position=P.astype('<f4'), normal=N.astype('<f4'), color=C.astype('<f4'), finish=S.astype('<f4'), lids=L.astype('<f4'), joint=B.astype('<u2'), index=T.astype('<u4'))
        if weights is not None: arrays.pop('joint'); arrays['joints'] = np.array([order.index(n) for n in weights[0].ravel()], '<u2'); arrays['weights'] = weights[1].astype('<f4')
        if slot is not None: arrays['slot'] = slot.astype('<f4')
        head = dict(kind=s.kind, bones=bones, arrays={}); body = b''
        for key, x in arrays.items(): head['arrays'][key] = [len(body), x.size, x.dtype.str]; body += x.tobytes() + b'\0' * (-x.nbytes % 4)
        path = str(path); open(path + '.bin', 'wb').write(body); json.dump(head, open(path + '.json', 'w'))
        big = ', '.join(f'{k} {v}' for k, v in sorted(s.log, key=lambda r: -r[1])[:7])
        print(f'[office] {s.kind}: {len(P)} vertices, {len(T)} triangles, {len(order)} bones, size {(P.max(0) - P.min(0)).round(2).tolist()}, light {time.time() - t0:.1f}s. Largest: {big}', flush=True)


def profile_of(r, n): return profile(r, np.linspace(0, 1, n))
