"""Things to wear. Each is modelled once in its own unit space and fitted to whoever puts it on.
crown: head radius 1 at the brim, y = 0. neck: collar radius 1. eyes: pupils at x = -1 and 1. pin: radius 1 facing +z."""
from .clay import *


def beret(f, a, b):
    f.clay(egg((.06, .20, -.02), (1.18, .31, 1.12), rot(z=-6)), a, 'cloth', tag='beret')
    f.clay(hoop((0, .02, 0), .94, .10), b, 'cloth', tag='band'); f.clay(limb([(.05, .42, 0), (.09, .60, .01), (.17, .70, 0)], [.06, .05, .055]), a, 'cloth', tag='stalk')
def straw(f, a, b):
    top = join(.12, egg((0, .30, 0), (.86, .52, .86)), egg((0, .12, 0), (.95, .32, .95))).above(-.04, .03)
    weave = lambda p: .012 * np.sin(p[:, 1] * 62)
    f.clay(top.bump(weave, .02), a, 'cloth', tag='crown')
    brim = lambda p: .010 * np.sin(np.hypot(p[:, 0], p[:, 2]) * 58)
    f.clay(Field(lambda p: egg((0, 0, 0), (1.62, .065, 1.62))(p + np.stack([p[:, 0] * 0, .10 * (np.hypot(p[:, 0], p[:, 2]) / 1.6) ** 3 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 2 + pi) * 1, p[:, 0] * 0], 1)), [-1.64, -.2, -1.64], [1.64, .2, 1.64]).bump(brim, .02), a, 'cloth', tag='brim')
    f.clay(wrap(top, block((0, .14, 0), (2, .115, 2), .01), .05), b, 'cloth', tag='ribbon')
def beanie(f, a, b):
    f.clay(egg((0, .10, 0), (1.03, .98, 1.03)).above(-.02).bump(lambda p: .022 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 22) * step(1.05, .6, p[:, 1]), .03), a, 'cloth', tag='knit')
    f.clay(hoop((0, .06, 0), 1.0, .135).bump(lambda p: .02 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 30), .03), b, 'cloth', tag='cuff'); f.clay(egg((0, 1.18, 0), .27).ruffle(.035, 9), b, 'cloth', tag='pompom')
def party(f, a, b):
    f.clay(limb([(0, .0, 0), (0, 1.0, 0), (0, 1.95, 0)], [.80, .42, .04]).above(.0, .03), a, 'cloth', [(Field(lambda p: np.abs(((p[:, 1] * 1.5 + np.arctan2(p[:, 0], p[:, 2]) / (2 * pi)) % 1) - .5) - .17, [-9] * 3, [9] * 3), b)], tag='cone')
    f.clay(egg((0, 1.98, 0), .20).ruffle(.03, 10), b, 'cloth', tag='pompom')
def crown(f, a, b):
    ring = Field(lambda p: np.maximum(np.abs(np.hypot(p[:, 0], p[:, 2]) - .92 - .12 * p[:, 1]) - .055, np.maximum(-p[:, 1], p[:, 1] - .42 - .30 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 5))) - .015, [-1.15, -.03, -1.15], [1.15, .78, 1.15], fine=.12)
    f.clay(ring, a, 'metal', tag='crown')
    for i in range(5):
        t = 2 * pi * i / 5; d = np.array([math.sin(t), 0, math.cos(t)]); f.bead(d * 1.01 + (0, .74, 0), .085, a, 'metal', (0, 1, 0), 1); f.bead(d * .985 + (0, .27, 0), .085, b, 'gloss', d, .7)
def phones(f, a, b):
    f.clay(limb([(1.10, -.55, 0), (1.12, .15, 0), (.72, .82, 0), (0, 1.06, 0), (-.72, .82, 0), (-1.12, .15, 0), (-1.10, -.55, 0)], .09, .13, (0, 0, 1), n=28), a, 'satin', tag='band')
    for k in (1, -1):
        d = (k, 0, 0); f.lathe([(.30, -.10), (.38, -.04), (.38, .10), (.30, .17), (.18, .17), (.16, .13), (0, .13)], (k * 1.08, -.62, 0), d, [a, a, a, b, b, b], 'satin', 30); f.clay(hoop((k * 1.0, -.62, 0), .30, .095, d), b, 'cloth', tag='cushion')
def cap(f, a, b):
    f.clay(egg((0, .10, 0), (1.02, .80, 1.02)).above(-.02).seam(plane((0, 0, 0), (1, 0, 0)), .02, .03), a, 'cloth', tag='cap')
    f.clay(Field(lambda p: egg((0, -.02, .92), (.80, .07, .74))(p + np.stack([p[:, 0] * 0, .16 * p[:, 0] ** 2, p[:, 0] * 0], 1)), [-.85, -.32, .1], [.85, .1, 1.7]).cut(egg((0, .1, 0), (.93, .9, .93)), .03), b, 'cloth', tag='peak'); f.bead((0, .88, 0), .09, b, 'cloth', (0, 1, 0))
def flower(f, a, b):
    for i in range(6):
        t = 2 * pi * i / 6; f.clay(egg((.52 * math.sin(t), .52 * math.cos(t), .10), (.36, .30, .13), rot(z=90 - math.degrees(t))), a, 'cloth', tag='petal')
    f.clay(egg((0, 0, .18), (.33, .33, .2)), b, 'cloth', tag='middle')
def bow(f, a, b):
    for k in (1, -1): f.clay(limb([(k * .1, 0, .05), (k * .6, .1, .10), (k * 1.05, .06, .0)], [.16, .42, .50], [.12, .22, .16], (0, 0, 1)).seam(plane((0, .04, 0), (0, 1, 0)), .05, .06), a, 'cloth', tag='loop')
    f.clay(egg((0, 0, .1), (.23, .27, .24)), b, 'cloth', tag='knot')
def badge(f, a, b):
    f.clay(plate(outline(star(1.02, 5, .56), 0), (0, 0, .12), .30, .10), a, 'metal', tag='star'); f.bead((0, 0, .26), .26, b, 'gloss')
def bell(f, a, b):
    f.clay(hoop((0, 0, 0), 1.03, .085), a, 'cloth', tag='collar')
    c = np.array([0, -.17, 1.13]); g = egg(c, .23); f.clay(g, b, 'metal', [(block(c + (0, -.1, .2), (.03, .1, .1), .01), '3a2a22', 'rubber'), (egg(c + (0, -.01, .22), .05), '3a2a22', 'rubber')], tag='bell'); f.clay(hoop(c + (0, .02, 0), .235, .025), b, 'metal', tag='rim')
def scarf(f, a, b):
    f.clay(join(.06, hoop((0, .06, 0), 1.03, .15), hoop((0, -.08, .02), 1.06, .13, (.05, 1, .06))).ruffle(.015, 5), a, 'cloth', tag='scarf')
    k = np.array([.42, -.05, 1.04]); f.clay(egg(k, (.18, .17, .15)), a, 'cloth', tag='knot')
    f.clay(limb([k, k + (.10, -.32, .10), k + (.14, -.74, .06)], [.13, .19, .22], [.09, .075, .06], (0, .1, 1)), a, 'cloth', [(block(k + (.12, -.56, .1), (.5, .045, .4), .01), b), (block(k + (.12, -.70, .1), (.5, .045, .4), .01), b)], tag='end')
def bowtie(f, a, b):
    f.clay(hoop((0, 0, 0), 1.0, .06), b, 'cloth', tag='collar'); c = np.array([0, -.05, 1.10])
    for k in (1, -1): f.clay(limb([c + (k * .04, 0, 0), c + (k * .24, .02, .02), c + (k * .44, .0, -.04)], [.07, .17, .215], [.05, .09, .07], (0, 0, 1)), a, 'cloth', tag='wing')
    f.clay(egg(c + (0, 0, .03), (.09, .105, .09)), b, 'cloth', tag='knot')
def glasses(f, a, b):
    for k in (1, -1): f.clay(hoop((k, 0, .16), .66, .065, (k * .14, 0, 1)), a, 'satin', tag='rim'); f.wire([(k * 1.62, .12, .10), (k * 2.05, .16, -.35), (k * 2.2, .16, -1.0)], .05, a)
    f.wire([(-.38, .14, .20), (0, .24, .26), (.38, .14, .20)], .055, a)
def shades(f, a, b):
    for k in (1, -1):
        c = (k, 0, .20); f.clay(plate(outline([(-.74, .46), (.74, .46), (.70, -.18), (.34, -.60), (-.34, -.60), (-.70, -.18)], 6), c, .10, .045, (k * .14, 0, 1)), a, 'satin', tag='rim')
        f.clay(plate(outline([(-.60, .35), (.60, .35), (.57, -.15), (.28, -.48), (-.28, -.48), (-.57, -.15)], 6), np.array(c) + (0, 0, .035), .09, .04, (k * .14, 0, 1)), b, 'glass', tag='lens'); f.wire([(k * 1.66, .30, .12), (k * 2.05, .28, -.35), (k * 2.2, .26, -1.0)], .06, a)
    f.wire([(-.36, .30, .24), (0, .34, .28), (.36, .30, .24)], .07, a)


# item: builder, anchor, default colours, share of the head's half width where a hat sits
ITEMS = dict(beret=(beret, 'crown', '2f7d62', '24604c', .74), straw=(straw, 'crown', 'efcd83', 'd9684f', .80), beanie=(beanie, 'crown', 'd8604f', 'f6ead6', .82), party=(party, 'crown', '4aa3c7', 'ffd166', .50),
             crown=(crown, 'crown', 'f0bd4e', 'e2553f', .62), phones=(phones, 'crown', '35b5ae', 'f5e6c8', .90), cap=(cap, 'crown', '3f6fb0', '2c4f86', .88), flower=(flower, 'pin', 'ff9aa8', 'ffd166', 0), bow=(bow, 'pin', 'e8607a', 'c94863', 0),
             badge=(badge, 'pin', 'f0bd4e', 'e2553f', 0), bell=(bell, 'neck', 'd9483f', 'f2c14e', 0), scarf=(scarf, 'neck', 'd9684f', 'f6ead6', 0), bowtie=(bowtie, 'neck', 'd9483f', 'a83330', 0), glasses=(glasses, 'eyes', '7a4a2a', 'f0bd4e', 0), shades=(shades, 'eyes', '2a2433', '1b2440', 0))


def build(name, main=None, accent=None):
    from .parts import Figure
    if name not in ITEMS: raise KeyError(f'no {name!r} to wear, there is {", ".join(ITEMS)}')
    fn, anchor, a, b, grip = ITEMS[name]; g = Figure('item', 1., .1 ** -1 if anchor == 'pin' else .155 ** -1 if anchor == 'eyes' else .30 ** -1); g.bone('Hull', (0, 0, 0)); fn(g, main or a, accent or b); return g, anchor, grip


def width(field, y, z=0.):
    """Half width and half depth of a shape at a height."""
    x = land(field, [(0, y, z)], (1, 0, 0), 1.2)[0][0]; f = land(field, [(0, y, 0)], (0, 0, 1), 1.2)[0][2]; b = land(field, [(0, y, 0)], (0, 0, -1), 1.2)[0][2]
    return max(x, .001), max((f - b) / 2, .001), (f + b) / 2


def wear(f, name, main=None, accent=None, size=1., shift=(0, 0, 0), tilt=(0, 0, 0), at=None, on=None, bone=None):
    """Put on something from the wardrobe. It measures the head, neck or eyes and fits itself.
    Pinned things (flower, bow, badge) need at=(x, y) on the head, or on='body'."""
    g, anchor, grip = build(name, main, accent); head = f.shape.get('head'); field = f.shape[on] if isinstance(on, str) else (on or head)
    if anchor == 'crown':
        ys = np.linspace(field.hi[1] - .012, field.lo[1], 60); w = np.array([width(field, y)[0] for y in ys]); top = int(np.argmax(w)); i = int(np.argmax(w >= w[top] * grip)); x, d, z = width(field, ys[i]); y = ys[i]
        c = np.array([0, y, z]); k = np.array([x, (x + d) / 2, d]) * 1.02; M = np.eye(3); bone = bone or 'Face'
        if name == 'phones':        # the band follows the head, the cups keep their shape
            s = ((land(field, [(0, 0, z)], (0, 1, 0), 2.)[0][1] - y + .05) / k[1] + .35) / 1.45
            for P in g.v: P[:, 1] = np.where(P[:, 1] > -.35, (P[:, 1] + .35) * s - .35, P[:, 1])
    elif anchor == 'neck':
        body = f.shape['body']; both = join(.0, head, body) if head is not body else head; y = f.bones['Face'][0][1] - .03 if 'Face' in f.bones else float(both.middle[1]); x, d, z = width(body if head is not body else both, y); c = np.array([0, y, z]); k = np.array([max(x, .16) + .035, (x + d) / 2 + .03, max(d, .15) + .035]); M = np.eye(3); bone = bone or 'Hull'
    elif anchor == 'eyes':
        if not f.sockets: raise ValueError('make the eyes before the glasses')
        a, b = f.sockets[0][0], f.sockets[1][0]; c = (a + b) / 2; c[2] += .012; k = np.full(3, abs(a[0] - b[0]) / 2); M = np.eye(3); bone = bone or 'Face'
    else:
        x, y = at or ((.22, 1.12) if on != 'body' else (.12, .52)); p = land(field, [(x, y, 0)], (0, 0, 1))[0]; n = gradient(field, p[None], .02)[0]; c = p; M = facing(unit(n + (0, 0, .25))); k = np.full(3, .1); bone = bone or ('Hull' if on == 'body' else 'Face')
    k = k * size; R = M @ rot(*tilt); c = c + np.asarray(shift, float); f.use(bone)
    for P, N, C, S, T0, n0 in zip(g.v, g.n, g.c, g.s, g.t, np.cumsum([0, *map(len, g.v)])):
        i = f.count; f.add(c + (P * k) @ R.T, (N / k) @ R.T, T0 - n0, np.zeros(3), S, bone, tag=name); f.c[-1] = C
    return c
