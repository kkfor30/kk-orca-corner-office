"""Clay: shapes as signed distance fields, and the mesher that turns them into triangles.

Everything uses the office's own axes: x is the figure's LEFT, y is UP, z is the FRONT it looks to.
Negative distance is inside. A Field knows its own bounds, so nothing here asks for a box.
"""
import math
import numpy as np

F = np.float32
pi = math.pi


# ---- colour ------------------------------------------------------------------
def rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F)


def to_linear(c):
    c = np.asarray(c, F)
    return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def mix(a, b, t):
    """Mix two colours (hex or arrays). t may be a number or one value per point."""
    a = rgb(a) if isinstance(a, str) else np.asarray(a, F)
    b = rgb(b) if isinstance(b, str) else np.asarray(b, F)
    t = np.asarray(t, F)
    return a + (b - a) * (t[..., None] if t.ndim else t)


def step(a, b, x):
    """Smooth 0..1 as x goes from a to b."""
    t = np.clip((np.asarray(x, F) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def soft(color, amount=1.):
    """The default pigment: one hex becomes a gentle top-light with a richer, deeper underside."""
    c = rgb(color)
    grey = c.mean()
    c = np.clip(grey + (c - grey) * 1.10, 0, 1)
    low = np.clip((grey + (c - grey) * 1.16) * (1 - .17 * amount), 0, 1)
    high = c + (1 - c) * .045 * amount
    def paint(p, n):
        lo, hi = p[:, 1].min(), p[:, 1].max()
        t = np.clip((p[:, 1] - lo) / max(1e-6, hi - lo) * .72 + n[:, 1] * .14 + .14, 0, 1)
        return np.where(t[:, None] < .5, mix(low, c, t * 2), mix(c, high, t * 2 - 1))
    return paint


def fade(*stops, axis=1):
    """fade((0, 'hex'), (.4, 'hex')): pigment by position along an axis (1 = height)."""
    xs = [s[0] for s in stops]; cs = np.stack([rgb(s[1]) for s in stops])
    return lambda p, n: np.stack([np.interp(p[:, axis], xs, cs[:, i]) for i in range(3)], -1).astype(F)


def dusted(paint, color, where, amount=.6):
    """Airbrush a second colour over a paint. where(p) returns 0..1."""
    base = soft(paint) if isinstance(paint, str) else paint
    return lambda p, n: mix(base(p, n), color, np.clip(where(p), 0, 1) * amount)


# ---- frames ------------------------------------------------------------------
def unit(v):
    v = np.asarray(v, float)
    return v / max(1e-9, np.linalg.norm(v))


def rot(x=0, y=0, z=0):
    """Rotation in degrees, x first. +x nods forward, +y turns to the figure's left, +z tips its left side up."""
    a, b, c = (math.radians(v) for v in (x, y, z)); s, k = math.sin, math.cos
    X = np.array([[1, 0, 0], [0, k(a), -s(a)], [0, s(a), k(a)]])
    Y = np.array([[k(b), 0, s(b)], [0, 1, 0], [-s(b), 0, k(b)]])
    Z = np.array([[k(c), -s(c), 0], [s(c), k(c), 0], [0, 0, 1]])
    return Z @ Y @ X


def facing(n, up=(0, 1, 0)):
    """Columns: right-hand x, up, and n as the local front (z)."""
    n = unit(n); up = np.asarray(up, float)
    if abs(n @ unit(up)) > .985: up = np.array([0, 0, -1.]) if abs(n[1]) > .5 else np.array([0, 1., 0])
    r = unit(np.cross(up, n))
    return np.stack([r, np.cross(n, r), n], 1)


# ---- fields --------------------------------------------------------------------
class Field:
    def __init__(s, f, lo, hi, fine=1.):
        s.f = f; s.lo = np.asarray(lo, F); s.hi = np.asarray(hi, F); s.fine = fine      # fine: the thinnest part
    def __call__(s, p): return s.f(p)
    def far(s, p):
        q = np.maximum(np.maximum(s.lo - p, p - s.hi), 0)
        return np.sqrt((q * q).sum(-1))
    @property
    def middle(s): return (s.lo + s.hi) / 2
    @property
    def size(s): return s.hi - s.lo
    def near(s, p, pad):
        """The exact value near the shape, a safe bound further away."""
        far = s.far(p); m = far < pad
        if m.all(): return s.f(p)
        out = far + 0
        if m.any(): out[m] = s.f(p[m])
        return out
    # shaping
    def grow(s, d): return Field(lambda p: s.f(p) - d, s.lo - d, s.hi + d, s.fine)
    def flip(s):
        """The same shape on the figure's other side."""
        m = np.array([-1, 1, 1], F)
        return Field(lambda p: s.f(p * m), [-s.hi[0], *s.lo[1:]], [-s.lo[0], *s.hi[1:]], s.fine)
    def both(s, blend=.0): return join(blend, s, s.flip())
    def move(s, x=0, y=0, z=0):
        d = np.array([x, y, z], F)
        return Field(lambda p: s.f(p - d), s.lo + d, s.hi + d, s.fine)
    def turn(s, matrix, about=None):
        """Rotate about a point (the middle by default)."""
        M = np.asarray(matrix, F); c = np.asarray(s.middle if about is None else about, F)
        box = np.array([[a[0], b[1], d[2]] for a in (s.lo, s.hi) for b in (s.lo, s.hi) for d in (s.lo, s.hi)]) - c
        box = box @ M.T + c
        return Field(lambda p: s.f((p - c) @ M + c), box.min(0), box.max(0), s.fine)
    def cut(s, other, blend=.012):
        """Remove another shape, with a rounded edge."""
        return Field(lambda p: -smin(-s.f(p), other.near(p, blend * 2 + .05), blend), s.lo, s.hi, s.fine)
    def meet(s, other, blend=.012):
        """Keep only what is inside both."""
        return Field(lambda p: -smin(-s.f(p), -other(p), blend), np.maximum(s.lo, other.lo) - .01, np.minimum(s.hi, other.hi) + .01, min(s.fine, other.fine))
    def above(s, y, blend=.01): return s.meet(plane((0, y, 0), (0, -1, 0)), blend)
    def below(s, y, blend=.01): return s.meet(plane((0, y, 0), (0, 1, 0)), blend)
    def bump(s, height, reach=.03):
        """Raise the surface by height(p). Negative numbers carve."""
        return Field(lambda p: s.f(p) - height(p), s.lo - reach, s.hi + reach, s.fine)
    def seam(s, line, depth=.007, width=.009):
        """Press a groove along the edge of another field: stitches, panels, folds."""
        return s.bump(lambda p: -depth * np.exp(-(line(p) / width) ** 2), 0)
    def ruffle(s, depth, scale, seed=0):
        """Uneven, hand-made surface."""
        return s.bump(lambda p: depth * noise(p, scale, seed), abs(depth))


def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6


def join(blend, *fields):
    """Melt shapes together. blend is the width of the seam: .02 crisp, .10 like dough."""
    fields = [f for g in fields for f in (g if isinstance(g, (list, tuple)) else [g])]
    def f(p):
        d = fields[0].near(p, blend * 1.5 + .06)
        for g in fields[1:]: d = smin(d, g.near(p, blend * 1.5 + .06), blend)
        return d
    return Field(f, np.min([g.lo for g in fields], 0) - blend / 6, np.max([g.hi for g in fields], 0) + blend / 6, min(g.fine for g in fields))


def plane(at, n):
    """Half space, inside is behind n. For cutting only."""
    n = unit(n).astype(F); k = float(np.dot(n, at))
    return Field(lambda p: p @ n - k, [-9] * 3, [9] * 3)


def egg(at, r, turn=None):
    """Ellipsoid. r is a number or (x, y, z)."""
    c = np.asarray(at, F); r = np.broadcast_to(np.asarray(r, F), (3,)).astype(F); M = None if turn is None else np.asarray(turn, F)
    reach = r if M is None else np.sqrt(((M * r) ** 2).sum(1))
    def f(p):
        q = p - c
        if M is not None: q = q @ M
        a = np.sqrt(((q / r) ** 2).sum(-1)); b = np.sqrt(((q / (r * r)) ** 2).sum(-1))
        return a * (a - 1) / np.maximum(b, 1e-6)
    return Field(f, c - reach, c + reach, float(r.min()) * 2)


def block(at, half, round=.03, turn=None):
    """Rounded box. half is the half size (x, y, z)."""
    c = np.asarray(at, F); full = np.asarray(half, F); r = min(round, float(full.min()) * .98); h = full - r
    M = None if turn is None else np.asarray(turn, F)
    reach = full if M is None else np.abs(M) @ full
    def f(p):
        q = p - c
        if M is not None: q = q @ M
        q = np.abs(q) - h
        return np.sqrt((np.maximum(q, 0) ** 2).sum(-1)) + np.minimum(q.max(-1), 0) - r
    return Field(f, c - reach, c + reach)


def hoop(at, R, r, axis=(0, 1, 0), squash=(1, 1)):
    """Ring around an axis. squash scales the ring in its own plane."""
    c = np.asarray(at, F); M = facing(axis).astype(F); sx, sy = squash
    def f(p):
        q = (p - c) @ M
        a = np.sqrt((q[:, 0] / sx) ** 2 + (q[:, 1] / sy) ** 2) - R
        return (np.sqrt((a * min(sx, sy)) ** 2 + q[:, 2] ** 2) - r)
    e = np.abs(M) @ np.array([(R + r) * sx, (R + r) * sy, r])
    return Field(f, c - e, c + e, r * 2)


def curve(pts, n=14):
    """Smooth line through the points."""
    p = [np.asarray(v, float) for v in pts]
    if len(p) == 2: return np.stack([p[0] + (p[1] - p[0]) * t for t in np.linspace(0, 1, n)])
    p = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]; out = []
    for s in np.linspace(0, len(p) - 3, n):
        i = min(int(s), len(p) - 4); t = s - i; a, b, c, d = p[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.stack(out)


def profile(w, t):
    return np.array([w(x) for x in t]) if callable(w) else (np.interp(t, np.linspace(0, 1, len(w)), w) if hasattr(w, '__len__') else np.full(len(t), w))


def limb(pts, width, thick=None, flat_to=None, n=14, raw=False):
    """A tapered tube through points: arms, tails, horns, leaves. width is a number, a list of
    radii along the way, or a function of 0..1. thick flattens it along the flat_to direction."""
    C = np.asarray(pts, float) if raw else curve(pts, n)
    n = len(C); t = np.linspace(0, 1, n); A = profile(width, t); B = A if thick is None else profile(thick, t)
    T = np.gradient(C, axis=0); T /= np.maximum(1e-9, np.linalg.norm(T, axis=1))[:, None]
    O = np.tile(np.asarray(flat_to if flat_to is not None else ((0, 0, 1) if abs(T[:, 2]).mean() < .8 else (0, 1, 0)), float), (n, 1))
    O = O - (O * T).sum(1)[:, None] * T; O /= np.maximum(1e-6, np.linalg.norm(O, axis=1))[:, None]
    C, A, B, O = [v.astype(F) for v in (C, A, B, O)]; big = np.maximum(A, B)[:, None]
    def f(p):
        best = np.full(len(p), 9e9, F); idx = np.zeros(len(p), int); par = np.zeros(len(p), F)
        for i in range(n - 1):
            d = C[i + 1] - C[i]; h = np.clip(((p - C[i]) @ d) / max(1e-12, d @ d), 0, 1); q = p - C[i] - h[:, None] * d
            m = np.sqrt((q * q).sum(-1)) - (A[i] + (A[i + 1] - A[i]) * h); w = m < best
            best[w] = m[w]; idx[w] = i; par[w] = h[w]
        if thick is None: return best
        j = idx; h = par[:, None]; q = p - (C[j] + (C[j + 1] - C[j]) * h)
        o = O[j] + (O[j + 1] - O[j]) * h; o /= np.maximum(1e-6, np.sqrt((o * o).sum(-1)))[:, None]
        b = np.maximum(B[j] + (B[j + 1] - B[j]) * par, .0012); a = np.maximum(A[j] + (A[j + 1] - A[j]) * par, .0012)
        v = (q * o).sum(-1); s = np.sqrt(np.maximum((q * q).sum(-1) - v * v, 0))
        k = np.sqrt((s / a) ** 2 + (v / b) ** 2); g = np.sqrt((s / a ** 2) ** 2 + (v / b ** 2) ** 2)
        return k * (k - 1) / np.maximum(g, 1e-5)
    return Field(f, (C - big).min(0), (C + big).max(0), float(np.percentile(np.minimum(A, B), 40)) * 2)


def petal(w, tip=.0, belly=.42, root=.72):
    """Width profile of a leaf, lock or feather: slim root, full belly, drawn-out tip."""
    return lambda t: w * (root + (1 - root) * math.sin(pi * min(1, t / belly) / 2)) * (1 if t < belly else max(tip, (1 - ((t - belly) / (1 - belly)) ** 1.75)) ** .92) + .001


# ---- flat outlines -----------------------------------------------------------------
def outline(pts, smooth=0):
    """Signed distance to a closed flat outline [(x, y), ...]."""
    v = np.asarray(pts, F)
    if smooth: v = curve([*v[-2:], *v, *v[:2]], (len(v) + 3) * smooth)[2 * smooth:-(2 * smooth)].astype(F)
    def f(q):
        d = np.full(len(q), 9e9, F); s = np.ones(len(q), F)
        for i in range(len(v)):
            a, b = v[i], v[i - 1]; e = b - a; w = q - a
            r = w - e * np.clip((w @ e) / max(1e-12, e @ e), 0, 1)[:, None]; d = np.minimum(d, (r * r).sum(-1))
            c = np.stack([q[:, 1] >= a[1], q[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]]); s[c.all(0) | ~c.any(0)] *= -1
        return s * np.sqrt(d)
    f.reach = float(np.abs(v).max()) * 1.45; return f


def star(r, points=5, inner=.5):
    return [(r * k * math.sin(a), r * k * math.cos(a)) for i in range(points * 2) for a, k in ((pi * i / points, inner if i % 2 else 1),)]


def heart(r):
    return [(r * .062 * 16 * math.sin(a) ** 3, r * .062 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))) for a in np.linspace(0, 2 * pi, 40, endpoint=False)]


def plate(shape, at, thick=.03, round=.012, front=(0, 0, 1), up=(0, 1, 0), bow=0.):
    """A flat outline with thickness and soft edges: stamps, badges, leaves, envelopes, gears.
    bow curves it backwards towards the rim."""
    g = shape if callable(shape) else outline(shape); c = np.asarray(at, F); M = facing(front, up).astype(F); R = g.reach; r = min(round, thick * .49)
    def f(p):
        q = (p - c) @ M; a = g(q[:, :2]) + r
        b = np.abs(q[:, 2] + bow * (q[:, 0] ** 2 + q[:, 1] ** 2)) - thick / 2 + r
        return np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - r
    e = np.abs(M) @ np.array([R, R, thick + abs(bow) * R * R])
    return Field(f, c - e, c + e, thick)


def leaf(root, tip, width=.1, thick=.03, front=(0, 0, 1), bend=.0, belly=.45, vein=.006, point=1.):
    """A leaf, petal, feather or fin from root to tip, its face towards front. bend curls it backwards.
    belly: where it is widest. point: 1 sharp, .5 round."""
    root = np.asarray(root, float); d = np.asarray(tip, float) - root; L = float(np.linalg.norm(d)); u = unit(d); n = unit(np.asarray(front, float) - u * (u @ np.asarray(front, float))); r = np.cross(u, n); c = root + d / 2
    M = np.stack([r, u, n], 1).astype(F); c = c.astype(F); B = belly
    def f(p):
        q = (p - c) @ M; t = q[:, 1] / L + .5; k = np.clip(t, 0, 1); z = q[:, 2] + bend * L * (4 * (k - .5) ** 2 - 1)
        w = width * np.where(k < B, np.sqrt(np.clip(1 - ((B - k) / B) ** 2, 0, 1)) * .97 + .03, np.clip(1 - ((k - B) / (1 - B)) ** 2, 0, 1) ** (.5 + .35 * point)) + .002
        edge = np.clip(np.abs(q[:, 0]) / w, 0, 1); h = thick / 2 * np.sqrt(np.clip(1 - edge ** 2.4, 0, 1)) * (.35 + .65 * np.clip(np.minimum(k * 6, (1 - k) * 4), 0, 1)); a = np.abs(q[:, 0]) - w; b = np.abs(z) - h
        b = b + vein * np.exp(-(q[:, 0] / (width * .10)) ** 2) * (z > 0); e = np.maximum(np.abs(t - .5) - .5, 0) * L
        return np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2 + e * e) + np.minimum(np.maximum(a * .7, b), 0) - .003
    e = np.abs(M) @ np.array([width + .01, L / 2 + .01, thick + abs(bend) * L + .01]); return Field(f, c - e, c + e, thick * .8)


def cone(at, r0, r1, height, round=.015):
    """Upright pot, cup, hat or lamp shade: radius r0 at the bottom, r1 at the top."""
    c = np.asarray(at, F); R = max(r0, r1); rr = min(round, height * .45, min(r0, r1) * .9 if min(r0, r1) > .02 else .004)
    pts = np.array([(-R * 3, rr), (r0 - rr, rr), (r1 - rr, height - rr), (-R * 3, height - rr)]); g = outline(pts)
    return Field(lambda p: g(np.stack([np.hypot(p[:, 0] - c[0], p[:, 2] - c[2]), p[:, 1] - c[1]], 1)) - rr, c + (-R, 0, -R), c + (R, height, R))


def wrap(base, region, thick=.022, lift=0., round=.008):
    """Clothing: a layer of even thickness on another shape, trimmed by a region."""
    round = min(round, thick * .45)
    def f(p):
        a = region(p) + round; b = np.abs(base(p) - lift - thick / 2) - thick / 2 + round
        return np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - round
    pad = thick + lift + .01
    return Field(f, np.maximum(base.lo - pad, region.lo - pad), np.minimum(base.hi + pad, region.hi + pad), thick)


def column(shape, at=(0, 0, 0), axis=(0, 0, 1), up=(0, 1, 0)):
    """An endless prism with a flat outline. Use it as a zone to print a shape onto a surface."""
    g = shape if callable(shape) else outline(shape); c = np.asarray(at, F); M = facing(axis, up).astype(F)
    return Field(lambda p: np.maximum(g(((p - c) @ M)[:, :2]), -((p - c) @ M)[:, 2] - .02), [-9] * 3, [9] * 3)


def noise(p, scale, seed=0):
    """Smooth value noise, about -1..1."""
    q = p * scale + seed * 17.13; i = np.floor(q).astype(np.int64); u = q - i; u = u * u * (3 - 2 * u)
    def h(o):
        v = i + np.array(o); n = (v[:, 0] * 73856093) ^ (v[:, 1] * 19349663) ^ (v[:, 2] * 83492791)
        n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff
        return (n % 65536) / 32768. - 1
    r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                r = r + h((a, b, c)) * (u[:, 0] if a else 1 - u[:, 0]) * (u[:, 1] if b else 1 - u[:, 1]) * (u[:, 2] if c else 1 - u[:, 2])
    return r.astype(F)


# ---- surface ---------------------------------------------------------------------
TETRA = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], F)


def gradient(f, p, e=.0022):
    g = sum(f(p + e * v)[:, None] * v for v in TETRA)
    return g / np.maximum(1e-8, np.sqrt((g * g).sum(-1)))[:, None]


def settle(f, p, times=2, reach=.008):
    """Pull points onto the surface."""
    e = .0018
    for _ in range(times):
        v = np.stack([f(p + e * k) for k in TETRA]); g = (v[:, :, None] * TETRA[:, None]).sum(0) / (4 * e); d = v.mean(0)
        p = p - np.clip(d / np.maximum(.25, (g * g).sum(-1)), -reach, reach)[:, None] * g
    return p


def land(f, pts, d, reach=.6):
    """Drop points onto a surface, coming from the side d points to."""
    d = unit(d).astype(F); p = np.asarray(pts, F).reshape(-1, 3) + d * reach
    for _ in range(90):
        k = f(p); p = p - (np.clip(k, .0002, .2) * .8 * (k > .0002))[:, None] * d
    return p


def nets(f, lo, hi, h):
    """Surface nets on a narrow band."""
    lo = np.asarray(lo, F) - h * 2; hi = np.asarray(hi, F) + h * 2; B = 8
    nb = np.maximum(1, np.ceil((hi - lo) / (h * B)).astype(int)); n = nb * B + 1
    bi = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3)
    mid = lo + (bi * B + B / 2).astype(F) * h; d = f(mid); live = np.abs(d) < h * B * 1.6
    V = np.full(n, 1., F)
    for b, s in zip(bi[~live], d[~live]):
        if s < 0: V[b[0] * B:b[0] * B + B + 1, b[1] * B:b[1] * B + B + 1, b[2] * B:b[2] * B + B + 1] = -1
    loc = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3); act = bi[live]
    for s in range(0, len(act), 300):
        ids = (act[s:s + 300, None] * B + loc[None]).reshape(-1, 3); V[ids[:, 0], ids[:, 1], ids[:, 2]] = f(lo + ids.astype(F) * h)
    S = V < 0; c = np.array(n) - 1
    total = sum(S[i:c[0] + i, j:c[1] + j, k:c[2] + k].astype(np.int8) for i in (0, 1) for j in (0, 1) for k in (0, 1))
    cell = np.argwhere((total > 0) & (total < 8))
    if not len(cell): raise ValueError('this shape is empty: check its cuts and its size')
    index = np.full(c, -1, np.int64); index[tuple(cell.T)] = np.arange(len(cell))
    acc = np.zeros((len(cell), 3), F); cnt = np.zeros(len(cell), F)
    for a in [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]:
        for ax in range(3):
            if a[ax]: continue
            b = list(a); b[ax] = 1; va = V[tuple((cell + a).T)]; vb = V[tuple((cell + b).T)]
            m = (va < 0) != (vb < 0); t = np.where(m, va / np.where(va == vb, 1, va - vb), 0)
            q = np.tile(np.array(a, F), (len(cell), 1)); q[:, ax] = t; acc[m] += q[m]; cnt[m] += 1
    pts = lo + (cell + acc / cnt[:, None]) * h; quads = []
    for ax in range(3):
        sl = [slice(0, k) for k in n]; sl[ax] = slice(0, n[ax] - 1); s2 = [slice(0, k) for k in n]; s2[ax] = slice(1, n[ax])
        A = S[tuple(sl)]; C = S[tuple(s2)]; e = np.argwhere(A != C); u, v = (ax + 1) % 3, (ax + 2) % 3
        e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < c[u]) & (e[:, v] < c[v])]; fl = A[tuple(e.T)]
        def at(du, dv):
            q = e.copy(); q[:, u] -= du; q[:, v] -= dv; return index[tuple(q.T)]
        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1); q[~fl] = q[~fl][:, ::-1]; quads.append(q)
    return pts.astype(F), np.concatenate(quads)


def halve(p, t, ue, inv, mark, at):
    """Put a point on every marked edge (at: where along it) and re-triangle around them."""
    new = np.full(len(ue), -1); new[mark] = len(p) + np.arange(mark.sum()); p = np.concatenate([p, p[ue[mark, 0]] + (p[ue[mark, 1]] - p[ue[mark, 0]]) * at[mark, None]]).astype(F); m = new[inv].reshape(3, -1).T; k = (m >= 0).sum(1); T, Q = [t[k == 0]], [np.flatnonzero(k == 0)]
    def put(w, *tris): T.extend(np.stack(x, 1) for x in tris); Q.extend([w] * len(tris))
    w = np.flatnonzero(k == 3)
    if len(w): (a, b, c), (x, y, z) = t[w].T, m[w].T; put(w, (a, x, z), (x, b, y), (z, y, c), (x, y, z))
    for r in range(3):
        i, j, l = r, (r + 1) % 3, (r + 2) % 3
        w = np.flatnonzero((k == 1) & (m[:, i] >= 0)); a, b, c, x = t[w, i], t[w, j], t[w, l], m[w, i]; put(w, (a, x, c), (x, b, c))
        w = np.flatnonzero((k == 2) & (m[:, l] < 0)); a, b, c, x, y = t[w, i], t[w, j], t[w, l], m[w, i], m[w, j]; put(w, (x, b, y), (a, x, y), (a, y, c))
    return p, np.concatenate(T), np.concatenate(Q)


def refine(p, t, field, length, close=.0022):
    """Smaller triangles where a zone's edge will pass. Returns p, t and the old triangle each one came from."""
    parent = np.arange(len(t))
    for _ in range(4):
        d = field(p); e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e.sort(1); ue, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(-1)
        size = np.linalg.norm(p[ue[:, 0]] - p[ue[:, 1]], axis=1); mark = size > length; A, B = p[ue[mark, 0]], p[ue[mark, 1]]; at = np.full(len(ue), .5)
        # a thin stripe can hide inside one long edge: feel along it, and cut in the middle of the stripe
        ks = np.linspace(0, 1, int(np.clip(size.max() / length, 4, 24)) + 1); side = np.stack([d[ue[mark, 0]] > 0, *[field((A + (B - A) * k).astype(F)) > 0 for k in ks[1:-1]], d[ue[mark, 1]] > 0])
        turns = (side[1:] != side[:-1]).sum(0); odd = side != side[0]; i0 = odd.argmax(0); rest = np.where(np.arange(len(ks))[:, None] >= i0, ~odd, False); i1 = np.where(rest.any(0), rest.argmax(0), len(ks) - 1)
        at[mark] = np.where(turns > 1, (ks[i0] + ks[np.maximum(i1 - 1, i0)]) / 2, .5)
        # the colour edge inside a triangle is a straight cut from side to side: cut again where the real line bows away from it
        side = d[ue] > 0; cross = side[:, 0] != side[:, 1]; k = np.where(cross, d[ue[:, 0]] / np.where(cross, d[ue[:, 0]] - d[ue[:, 1]], 1), 0)[:, None]; X = p[ue[:, 0]] + (p[ue[:, 1]] - p[ue[:, 0]]) * k
        E = inv.reshape(3, -1).T; hit = cross[E]; w = np.flatnonzero(hit.sum(1) == 2); bows = np.zeros(len(ue), bool)
        if len(w):
            pair = E[w][hit[w]].reshape(-1, 2); w = w[np.abs(field((X[pair[:, 0]] + X[pair[:, 1]]) / 2)) > close]; bows[E[w].reshape(-1)] = True
        mark[mark] = turns > 1; mark |= bows & (size > length)
        if not mark.any(): break
        p, t, old = halve(p, t, ue, inv, mark, at); parent = parent[old]
    return p.astype(F), t, parent


def split(p, t, field):
    """Cut triangles where d changes sign, so a colour edge is a clean line.
    Returns p, t, whether each triangle is outside, and the old triangle it came from."""
    d = field(p); d = np.where(np.abs(d) < 1e-5, 1e-5, d); pos = d > 0; k = pos[t].sum(1); whole = (k == 0) | (k == 3); q = np.arange(len(t))
    x = t[~whole]; many = k[~whole]
    if not len(x): return p, t, pos[t[:, 0]], q
    lone = np.where((many == 1)[:, None], pos[x], ~pos[x]).argmax(1); r = np.arange(len(x))
    a, b, c = x[r, lone], x[r, (lone + 1) % 3], x[r, (lone + 2) % 3]
    e = np.concatenate([np.stack([a, b], 1), np.stack([a, c], 1)]); e.sort(1)
    ue, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(-1)
    A, B = p[ue[:, 0]], p[ue[:, 1]]; lo, hi = np.zeros(len(ue)), np.ones(len(ue)); up = d[ue[:, 0]] > 0
    for _ in range(9):
        mid_ = (lo + hi) / 2; same = (field((A + (B - A) * mid_[:, None]).astype(F)) > 0) == up; lo = np.where(same, mid_, lo); hi = np.where(same, hi, mid_)
    new = A + (B - A) * ((lo + hi) / 2)[:, None]; ab, ac = inv[:len(x)] + len(p), inv[len(x):] + len(p); side = many == 1
    return (np.concatenate([p, new.astype(F)]), np.concatenate([t[whole], np.stack([a, ab, ac], 1), np.stack([ab, b, c], 1), np.stack([ab, c, ac], 1)]),
            np.concatenate([k[whole] == 3, side, ~side, ~side]), np.concatenate([q[whole], *[q[~whole]] * 3]))
