"""blender -b --factory-startup -P adopt.py -- <adopt.json> <out folder>
Turns any finished model into an office figure: upright, facing front, on the floor, light enough, painted per vertex, with joints."""
import json, math, sys, traceback
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from figurekit import *
from figurekit.clay import Field, to_linear

spec_file, out = Path(sys.argv[-2]), Path(sys.argv[-1])
say = lambda t: print('[office] ' + t, flush=True)
to_srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)


def load(file):
    kind = file.suffix.lower(); before = set(bpy.data.objects)
    if kind in ('.glb', '.gltf'): bpy.ops.import_scene.gltf(filepath=str(file))
    elif kind == '.obj': bpy.ops.wm.obj_import(filepath=str(file))
    elif kind == '.stl': bpy.ops.wm.stl_import(filepath=str(file))
    elif kind == '.ply': bpy.ops.wm.ply_import(filepath=str(file))
    elif kind == '.fbx': bpy.ops.import_scene.fbx(filepath=str(file))
    else: raise ValueError(f'{file.name}: use .glb, .gltf, .obj, .fbx, .ply or .stl')
    return [o for o in bpy.data.objects if o not in before]


def material(m):
    """Colour (linear), picture, roughness, metal and glow of a material, as far as a plain viewer would see them."""
    r = dict(color=np.array([.8, .8, .8, 1.]), image=None, rough=.6, metal=0., glow=None, vertex=False)
    if not m: return r
    r['color'] = np.array(m.diffuse_color); tree = m.node_tree if getattr(m, 'node_tree', None) else None
    node = next((n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if tree else None
    if not node: return r
    get = lambda key: node.inputs[key] if key in node.inputs else None
    def behind(socket, depth=6):
        """The picture or vertex colour that feeds a socket, with whatever flat colour multiplies it."""
        if not socket.is_linked or not depth: return None, None
        n = socket.links[0].from_node
        if n.type == 'TEX_IMAGE' and n.image: return n.image, None
        if n.type in ('VERTEX_COLOR', 'ATTRIBUTE'): return 'vertex', None
        for i in n.inputs:
            if i.is_linked:
                img, _ = behind(i, depth - 1)
                if img is not None: return img, next((np.array(k.default_value) for k in n.inputs if k.type == 'RGBA' and not k.is_linked and k.enabled), None)
        return None, None
    base = get('Base Color'); r['color'] = np.array(base.default_value); img, tint = behind(base)
    if img == 'vertex': r['vertex'] = True; r['color'] = np.ones(4)
    elif img is not None: r['image'] = img; r['color'] = tint if tint is not None else np.ones(4)
    r['rough'] = float(get('Roughness').default_value) if not get('Roughness').is_linked else .6; r['metal'] = float(get('Metallic').default_value) if not get('Metallic').is_linked else 0.
    e, k = get('Emission Color'), get('Emission Strength')
    if e and k and not e.is_linked and k.default_value > .2 and max(e.default_value[:3]) > .1: r['glow'] = np.array(e.default_value)
    return r


def gather(objects):
    """Everything in one pile of triangles, in the office's axes: x left, y up, z front."""
    deps = bpy.context.evaluated_depsgraph_get(); P, T, U, M, V, mats = [], [], [], [], [], []; n = 0
    for o in objects:
        if o.type != 'MESH' or o.hide_render: continue
        e = o.evaluated_get(deps); me = e.to_mesh(); me.calc_loop_triangles()
        if not len(me.loop_triangles): continue
        p = np.empty((len(me.vertices), 3)); me.vertices.foreach_get('co', p.ravel()); W = np.array(e.matrix_world); p = p @ W[:3, :3].T + W[:3, 3]; p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
        t = np.empty((len(me.loop_triangles), 3), int); me.loop_triangles.foreach_get('vertices', t.ravel()); l = np.empty_like(t); me.loop_triangles.foreach_get('loops', l.ravel()); mi = np.empty(len(t), int); me.loop_triangles.foreach_get('material_index', mi)
        if np.linalg.det(W[:3, :3]) < 0: t, l = t[:, ::-1], l[:, ::-1]
        uv = np.zeros((len(me.loops), 2)); 
        if me.uv_layers.active: me.uv_layers.active.data.foreach_get('uv', uv.ravel())
        vc = np.ones((len(me.loops), 4)); ca = me.color_attributes.active_color
        if ca:
            raw = np.empty((len(ca.data), 4)); ca.data.foreach_get('color', raw.ravel()); li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li); vc = raw if ca.domain == 'CORNER' else raw[li]
        base = len(mats); slots = [s.material for s in o.material_slots] or [None]; mats += [material(m) for m in slots]
        if ca and np.ptp(vc[:, :3], 0).max() > .02:
            for k in mats[base:]: k['vertex'] = k['image'] is None      # painted straight onto the points
        P.append(p); T.append(t + n); U.append(uv[l]); V.append(vc[l]); M.append(np.clip(mi, 0, len(slots) - 1) + base); n += len(p); e.to_mesh_clear()
    if not P: raise ValueError('there is no mesh in this file')
    return np.concatenate(P), np.concatenate(T), np.concatenate(U), np.concatenate(M), np.concatenate(V), mats


def painter(P, T, U, M, V, mats):
    """color(points, material) -> linear rgb, read off the original surface."""
    pictures = {}
    def pixels(img):
        if img.name not in pictures:
            w, h = img.size; a = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]
            pictures[img.name] = to_linear(a) if img.colorspace_settings.name == 'sRGB' else a
        return pictures[img.name]
    trees = {}
    for m in np.unique(M): f = np.flatnonzero(M == m); trees[m] = (BVHTree.FromPolygons(P.tolist(), T[f].tolist()), f)
    def color(p, m):
        k = mats[m]
        if k['image'] is None and not k['vertex']: return np.tile(k['color'][:3], (len(p), 1))
        tree, faces = trees[m]; out = np.empty((len(p), 3)); pic = pixels(k['image']) if k['image'] is not None else None
        for i, q in enumerate(p):
            at, _, f, _ = tree.find_nearest(Vector(q)); f = faces[f]; a, b, c = P[T[f]]; v0, v1, v2 = b - a, c - a, np.array(at) - a
            d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; dd = d00 * d11 - d01 * d01; y, z = ((d11 * d20 - d01 * d21) / dd, (d00 * d21 - d01 * d20) / dd) if dd > 1e-18 else (0, 0); w = np.clip([1 - y - z, y, z], 0, 1); w /= w.sum()
            if pic is None: out[i] = w @ V[f][:, :3] * k['color'][:3]; continue
            u, v = w @ U[f]; h, wd = pic.shape[:2]; x, y = (u % 1) * wd - .5, (v % 1) * h - .5; x0, y0 = int(np.floor(x)), int(np.floor(y)); r, s = x - x0, y - y0
            g = lambda i, j: pic[j % h, i % wd]; out[i] = ((g(x0, y0) * (1 - r) + g(x0 + 1, y0) * r) * (1 - s) + (g(x0, y0 + 1) * (1 - r) + g(x0 + 1, y0 + 1) * r) * s) * k['color'][:3]
        return out
    return color


def turned(p, deg): a = math.radians(deg); return np.stack([p[:, 0] * math.cos(a) + p[:, 2] * math.sin(a), p[:, 1], -p[:, 0] * math.sin(a) + p[:, 2] * math.cos(a)], 1)


def facing_guess(P, T, C):
    """Left and right mirror each other. The face has more going on than the back of the head, and toes stick out forward."""
    rng = np.random.default_rng(1); a, b, c = (P[T[:, i]] for i in range(3)); area = np.linalg.norm(np.cross(b - a, c - a), axis=1); f = rng.choice(len(T), 5000, p=area / area.sum()); r = rng.random((5000, 2)); r[r.sum(1) > 1] = 1 - r[r.sum(1) > 1]; q = a[f] + (b[f] - a[f]) * r[:, :1] + (c[f] - a[f]) * r[:, 1:]; col = C[f]; mid = (P.min(0) + P.max(0)) / 2; q = q - mid; H = P[:, 1].max() - P[:, 1].min()
    n = np.cross(b - a, c - a)[f]; n /= np.maximum(1e-12, np.linalg.norm(n, axis=1))[:, None]
    from mathutils.kdtree import KDTree
    tree = KDTree(len(q)); [tree.insert(v, i) for i, v in enumerate(q)]; tree.balance()
    def uneven(axis):
        m = q.copy(); m[:, axis] *= -1; s = 0
        for v, k in zip(m[::4], col[::4]): _, i, d = tree.find(v); s += min(d / H, .2) + .25 * np.abs(col[i] - k).mean()
        return s / len(m[::4])
    ux, uz = uneven(0), uneven(2); base = 0 if ux <= uz * 1.02 else 90; best = None
    for turn in (base, base + 180):
        w, m = turned(q, turn), turned(n, turn); up = w[:, 1] > .02 * H; front, back = up & (m[:, 2] > .5), up & (m[:, 2] < -.5); busy = lambda s: float(np.linalg.norm(col[s].std(0))) if s.sum() > 20 else 0.
        low = w[:, 1] < -.40 * H; toes = float(w[low][:, 2].max() + w[low][:, 2].min()) / H if low.sum() > 20 else 0.; score = busy(front) - busy(back) + .6 * toes
        if best is None or score > best[0]: best = (score, turn)
    return best[1] % 360, abs(best[0])


def simplify(P, T, M, limit):
    me = bpy.data.meshes.new('a'); me.from_pydata(P.tolist(), [], T.tolist()); me.polygons.foreach_set('material_index', M.astype(np.int32)); [me.materials.append(bpy.data.materials.new(str(i))) for i in range(int(M.max()) + 1)]
    ob = bpy.data.objects.new('a', me); bpy.context.scene.collection.objects.link(ob); w = ob.modifiers.new('w', 'WELD'); w.merge_threshold = .0004
    if len(T) > limit: d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = limit / len(T); d.use_collapse_triangulate = True
    ev = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); ev.shade_smooth() if hasattr(ev, 'shade_smooth') else None; ev.set_sharp_from_angle(angle=math.radians(42)); ev.calc_loop_triangles()
    p = np.empty((len(ev.vertices), 3)); ev.vertices.foreach_get('co', p.ravel()); k = len(ev.loop_triangles); t, l = np.empty((k, 3), int), np.empty((k, 3), int); ev.loop_triangles.foreach_get('vertices', t.ravel()); ev.loop_triangles.foreach_get('loops', l.ravel()); m = np.empty(k, int); ev.loop_triangles.foreach_get('material_index', m)
    n = np.empty((len(ev.loops), 3)); ev.corner_normals.foreach_get('vector', n.ravel()); n = n[l]
    # one point per position, normal and material
    keys = np.concatenate([t.reshape(-1, 1), np.round(n.reshape(-1, 3) * 40), np.repeat(m, 3)[:, None]], 1).astype(int); _, first, inv = np.unique(keys, axis=0, return_index=True, return_inverse=True)
    return p[t.reshape(-1)[first]], n.reshape(-1, 3)[first], inv.reshape(-1, 3), np.repeat(m, 3)[first]


def islands(P, T):
    """Which loose piece each point belongs to, pieces that touch count as one."""
    up = np.arange(len(P)); _, same = np.unique(np.round(P / .0015).astype(int), axis=0, return_inverse=True); same = same.reshape(-1); first = np.full(same.max() + 1, -1); 
    def find(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for i, s in enumerate(same):
        if first[s] < 0: first[s] = i
        else: up[find(i)] = find(first[s])
    for a, b, c in T: up[find(b)] = find(a); up[find(c)] = find(a)
    return np.array([find(i) for i in range(len(P))])


def joints(P, T, H, want):
    """Head, two arms, two feet. want: {neck, arms, feet} heights and widths from the maker, or 0 to leave one out."""
    y, x = P[:, 1], np.abs(P[:, 0]); at = {}; rows = np.linspace(.32 * H, .72 * H, 41); wide = np.array([np.quantile(x[np.abs(y - r) < .03 * H], .97) if (np.abs(y - r) < .03 * H).sum() > 6 else 9 for r in rows])
    neck = want.get('neck'); dip = int(wide.argmin()); head = max(np.quantile(x[y > rows[dip]], .97), 1e-6) if (y > rows[dip]).any() else 0
    if neck is None: neck = float(rows[dip]) if 2 < dip < 38 and wide[dip] < .86 * head else .47 * H
    joint = np.full(len(P), 'Hull', object); share = np.ones(len(P)); at['Hull'] = (0, .24 * H, 0)
    if neck: joint[y > neck] = 'Face'; at['Face'] = (0, neck, 0)
    piece = islands(P, T); ids, count = np.unique(piece, return_counts=True); box = {i: (P[piece == i].min(0), P[piece == i].max(0)) for i in ids}
    top = neck or H; feet = want.get('feet', .16 * H); low = y < feet
    if feet and low.any():
        near, far = (low & (x < .02 * H)).sum(), low.sum()      # two feet leave a gap in the middle
        if near < .16 * far or 'feet' in want:
            for s, k in (('L', 1), ('R', -1)):
                m = low & (P[:, 0] * k > 0)
                if m.sum() > 8: joint[m] = 'Foot' + s; at['Foot' + s] = (float(np.median(P[m, 0])), feet * 1.1, float(np.median(P[m, 2])))
    if 'FootL' not in at and feet and 'feet' not in want:        # or two loose shoes
        for s, k in (('L', 1), ('R', -1)):
            m = np.isin(piece, [i for i in ids if box[i][1][1] < .24 * H and (box[i][0][0] + box[i][1][0]) * k > .06 * H and (box[i][1] - box[i][0]).max() > .06 * H])
            if m.sum() > 8: joint[m] = 'Foot' + s; at['Foot' + s] = (float(np.median(P[m, 0])), float(P[m, 1].max()), float(np.median(P[m, 2])))
    band = (y > feet) & (y < top); arms = want.get('arms'); trunk = float(np.quantile(x[band], .60)) if band.any() else 0
    if arms is None: arms = trunk * 1.12 if band.any() and np.quantile(x[band], .985) > trunk * 1.25 else 0
    loose = [i for i in ids if box[i][1][1] < top + .12 * H and box[i][0][1] > feet * .5 and abs(box[i][0][0] + box[i][1][0]) / 2 > .5 * trunk and abs(box[i][0][0] + box[i][1][0]) > (box[i][1][0] - box[i][0][0]) * .9 and (box[i][1] - box[i][0]).max() > .12 * H] if want.get('arms') is None else []
    for s, k in (('L', 1), ('R', -1)):
        m = np.isin(piece, [i for i in loose if box[i][0][0] * k + box[i][1][0] * k > 0]) if loose else band & (P[:, 0] * k > arms) if arms else np.zeros(len(P), bool)
        if m.sum() > 8: joint[m] = 'Paw' + s; q = P[m]; high = q[q[:, 1] > np.quantile(q[:, 1], .8)]; at['Paw' + s] = (float(high[:, 0].mean() * .85), float(high[:, 1].mean()), float(high[:, 2].mean()))
    # a small loose piece, such as an eye or a hat, moves with one joint only
    whole = {i for i, c in zip(ids, count) if (box[i][1] - box[i][0]).max() < .55 * H}
    for i in whole: m = piece == i; names, c = np.unique(joint[m].astype(str), return_counts=True); joint[m] = names[c.argmax()] if (box[i][0][1] + box[i][1][1]) / 2 < top or not neck else 'Face'
    names = np.full((len(P), 4), 'Hull', object); w = np.zeros((len(P), 4)); names[:, 0] = joint; w[:, 0] = 1; soft_ = ~np.isin(piece, list(whole)); r = .045 * H
    def blend(mask, name, d): t = np.clip(.5 - d / (2 * r), 0, 1); names[mask, 1] = name; w[mask, 1] = t[mask]; w[mask, 0] = 1 - t[mask]
    if neck: blend(soft_ & (joint == 'Hull') & (neck - y < r), 'Face', neck - y); blend(soft_ & (joint == 'Face') & (y - neck < r), 'Hull', y - neck)
    if not loose and arms:
        for s, k in (('L', 1), ('R', -1)):
            if 'Paw' + s in at: d = P[:, 0] * k - arms; blend(soft_ & (joint == 'Paw' + s) & (d < r), 'Hull', d)
    return at, names, w, dict(neck=round(float(neck), 3), arms=round(float(arms or 0), 3), feet=round(float(feet), 3) if 'FootL' in at else 0, loose_arms=bool(loose))


def adopt(kind, s, where):
    lead = kind == 'lead'; P, T, U, M, V, mats = gather(load((where / s['file']).resolve())); size = P.max(0) - P.min(0)
    if s.get('up') == 'z': P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)
    P = P - [(P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), (P[:, 2].min() + P[:, 2].max()) / 2]; H = 1.5 if lead else 1.; P = P * H / P[:, 1].max()
    paint = painter(P, T, U, M, V, mats); rough = np.zeros((len(T), 3))
    for m in np.unique(M): f = M == m; rough[f] = paint(P[T[f]].mean(1), m) if f.sum() < 9000 else paint(P[T[f]][:: max(1, f.sum() // 9000)].mean(1), m).mean(0)
    if 'turn' in s: turn, sure = s['turn'], 9
    else: turn, sure = facing_guess(P, T, rough)
    P = turned(P, turn); reach = max(P[:, 0].max() - P[:, 0].min(), .01)
    if reach > 1.75 * H / 1.5 * (1 if lead else 1.3): P = P * (1.75 * H / 1.5 * (1 if lead else 1.3) / reach)
    P[:, 0] -= (P[:, 0].min() + P[:, 0].max()) / 2; paint = painter(P, T, U, M, V, mats); high = float(P[:, 1].max())
    p, n, t, m = simplify(P, T, M, s.get('triangles', 22000 if lead else 12000)); c, fin = np.zeros((len(p), 3)), np.zeros((len(p), 3))
    for k in np.unique(m): g = m == k; q = mats[k]; c[g] = paint(p[g], k) if q['glow'] is None else q['glow'][:3]; fin[g] = (np.clip(q['rough'], .12, .9), min(q['metal'], .8), 0 if q['glow'] is None else .5)
    for _ in range(3):          # a picture has sharper edges than the mesh: add points where the colour jumps
        e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e.sort(1); ue, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(-1); jump = np.abs(to_srgb(c[ue[:, 0]]) - to_srgb(c[ue[:, 1]])).max(1); mark = (jump > .13) & (np.linalg.norm(p[ue[:, 0]] - p[ue[:, 1]], axis=1) > .011)
        if not mark.any() or mark.sum() > 9000: break
        a, b = ue[mark].T; old = len(p); mm = m[a]; p, t, _ = halve(p, t, ue, inv, mark, np.full(len(ue), .5)); n = np.concatenate([n, n[a] + n[b]]); n /= np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]; m = np.concatenate([m, mm]); fin = np.concatenate([fin, fin[a]]); add = np.zeros((len(mm), 3))
        for k in np.unique(mm): g = mm == k; add[g] = paint(p[old:][g], k)
        c = np.concatenate([c, add])
    f = Figure(kind); at, names, w, found = joints(p, t, high, s.get('joints', {}))
    for name, b in s.get('bones', {}).items():          # {"Tail": {"at": [x, y, z], "box": [[x, y, z], [x, y, z]], "parent": "Hull"}}
        a, z = np.array(b['box'], float); g = ((p > np.minimum(a, z)) & (p < np.maximum(a, z))).all(1); at[name] = b['at']; names[g, 0] = name; w[g] = [1, 0, 0, 0]
        if not g.any(): raise ValueError(f'the box for {name} catches nothing. The figure spans {p.min(0).round(2).tolist()} to {p.max(0).round(2).tolist()}')
    f.bone('Hull', at.pop('Hull'))
    for name, a in at.items(): f.bone(name, a, s.get('bones', {}).get(name, {}).get('parent', 'Hull'))
    f.use('Hull'); f.add(p, n, t, to_srgb(np.clip(c, 0, 1)), fin, tag='model')
    if s.get('eyes'):        # office eyes that blink, laid on the model's own face
        tree = BVHTree.FromPolygons(p.tolist(), t.tolist())
        def dist(q):
            o = np.empty(len(q), np.float32)
            for i, v in enumerate(q): a, nn, _, d = tree.find_nearest(Vector(v)); o[i] = d if (Vector(v) - a).dot(nn) > 0 else -d
            return o
        f.use('Face' if 'Face' in f.bones else 'Hull'); e = dict(s['eyes']); f.eyes(on=Field(dist, p.min(0), p.max(0)), at=tuple(e.pop('at')), **e)
    extra = sum(len(b) for b in f.b[1:]); order = list(f.bones); tail = np.concatenate([np.array(order, object)[b] for b in f.b[1:]]) if extra else np.empty(0, object)
    names = np.concatenate([names, np.stack([tail] + [np.full(extra, 'Hull', object)] * 3, 1)]); w = np.concatenate([w, np.tile([1., 0, 0, 0], (extra, 1))]); f.write(out / kind, weights=(names, w))
    say(f"{kind}: {len(T)} triangles in, {sum(map(len, f.t))} out. turned {turn} degrees{' (not sure, look at the picture)' if sure < .03 else ''}. joints {', '.join(f.bones)}. found {json.dumps(found)}")
    big = np.average(c, axis=0, weights=np.linalg.norm(c - c.mean(1, keepdims=True), axis=1) + .01); return dict(color='#' + ''.join(f'{int(round(v * 255)):02x}' for v in np.clip(to_srgb(big), 0, 1)), turn=turn, **found)


try:
    np.seterr(all='ignore'); spec = json.load(open(spec_file, encoding='utf-8-sig')); report = {}
    for kind in ('lead', 'helper'):
        if spec.get(kind): bpy.ops.wm.read_factory_settings(use_empty=True); report[kind] = adopt(kind, spec[kind], spec_file.resolve().parent)
    json.dump(report, open(out / 'report.json', 'w')); print('[office] done', flush=True)
except Exception:
    traceback.print_exc(); print('[office] FAILED', flush=True); sys.exit(3)
