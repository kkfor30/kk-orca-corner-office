"""Ready-made anatomy with proportions that read well at a hundred pixels: big head, low eyes, short limbs.
Every part returns its Field, so the next part can sit on it. Every number can be overridden."""
import math
from .clay import *
from .figure import Figure as Base


class Figure(Base):
    # ---- masses
    def body(s, color, wide=1., tall=1., deep=1., belly=None, coat='fur', zones=(), blend=.09, shape=None):
        """Pear-shaped trunk on the Hull bone, soles at y = 0. belly: colour of the front patch."""
        s.bone('Hull', (0, .36, 0))
        shape = shape or join(blend, egg((0, .33, 0), (.272 * wide, .27 * tall, .235 * deep)), egg((0, .52, 0), (.225 * wide, .20 * tall, .195 * deep)))
        z = list(zones)
        if belly: z.insert(0, (egg((0, .36, .30 * deep), (.185 * wide, .25 * tall, .26)), belly))
        s.shape['body'] = s.clay(shape, color, coat, z, tag='body'); return shape
    def head(s, color, wide=1., tall=1., deep=1., jowl=.5, coat='fur', zones=(), y=.945, shape=None, neck=.68):
        """Broad head, heavier below the eyes. jowl 0 is a ball, 1 is full cheeks. On the Face bone."""
        s.bone('Face', (0, neck, .02))
        shape = shape or join(.10, egg((0, y, .0), (.375 * wide, .325 * tall, .325 * deep)), egg((0, y - .085 * tall, .03), ((.33 + .085 * jowl) * wide, .225 * tall, .30 * deep)))
        s.shape['head'] = s.clay(shape, color, coat, zones, tag='head'); return shape
    def blob(s, color, r=(.33, .33, .29), y=None, coat='clay', zones=(), shape=None, pivot=None):
        """A helper that is one friendly lump: head and body in a single piece on the Hull bone."""
        y = y or r[1] + .07; s.bone('Hull', pivot or (0, y - .04, 0)); shape = shape or egg((0, y, 0), r)
        s.shape['head'] = s.shape['body'] = s.clay(shape, color, coat, zones, tag='blob'); return shape

    # ---- limbs. Each side gets its own bone.
    def sides(s, name, at, parent='Hull'):
        for k, l in ((1, 'L'), (-1, 'R')):
            s.bone(name + l, (k * at[0], at[1], at[2]), parent); yield k
    def arms(s, color, paw=None, at=(.225, .575, .03), reach=(.085, -.235, .13), thick=.078, coat='fur', mitten=1.12, zones=()):
        """Short arms resting on the belly. at: shoulder, reach: from shoulder to paw."""
        for k in s.sides('Paw', at):
            a = np.array(at) * (k, 1, 1); b = a + np.array(reach) * (k, 1, 1); m = (a + b) / 2 + (k * .035, 0, -.01)
            f = join(.03, limb([a, m, b], [thick * .92, thick * 1.05, thick * .9]), egg(b, thick * mitten))
            z = list(zones)
            if paw: z.append((plane(b + (a - b) * .22, unit(a - b)), paw))
            s.clay(f, color, coat, z, tag='arm')
    def legs(s, color, foot=None, at=(.135, .215, 0), size=1., long=1., coat='fur', sole=None):
        """Thighs and round feet that point forward."""
        for k in s.sides('Foot', at):
            x = k * at[0]
            f = join(.04, egg((x, .155, .0), (.108 * size, .12, .115 * size)), egg((x * 1.03, .066, .052 * long), (.104 * size, .068, .132 * size * long)))
            f = f.above(.002, .02)
            s.clay(f, color, coat, [(join(.02, egg((x * 1.03, .055, .06 * long), (.13 * size, .085, .16 * size * long))), foot)] if foot else (), tag='leg')
            if sole: s.pad(f, (x * 1.03, .062, .2), .05 * size, .034, sole, side=(0, .12, 1))

    # ---- head-gear that grows
    def ears(s, kind, color, inner=None, at=None, size=1., tilt=0., coat='fur', bone='Face'):
        """round, point, long, droop, fan. at: the root on the figure's left."""
        s.use(bone); at = np.array(at or dict(round=(.255, 1.175, .0), point=(.205, 1.16, .0), long=(.13, 1.2, -.01), droop=(.30, 1.12, .0), fan=(.33, 1.0, -.04))[kind], float)
        M = rot(z=-tilt); go = lambda *v: at + M @ (np.array(v, float) * size)
        if kind == 'round':
            c = go(.035, .06, 0); f = egg(c, (.125 * size, .125 * size, .058 * size)).cut(egg(c + (0, 0, .075 * size), (.082 * size, .082 * size, .045 * size)), .02); zone = egg(c + (0, 0, .06 * size), (.084 * size, .084 * size, .06 * size))
        elif kind == 'fan':
            c = go(.20, -.02, -.02); f = egg(c, (.27 * size, .285 * size, .05 * size), rot(y=-14 + 0, z=-tilt)); f = join(.04, f, egg(c + np.array([-.05, -.13, 0]) * size, (.17 * size, .20 * size, .045 * size), rot(y=-14, z=-14 - tilt)))
            f = f.cut(egg(c + np.array([.01, -.02, .075]) * size, (.20 * size, .22 * size, .058 * size), rot(y=-14, z=-tilt)), .03); zone = egg(c + np.array([.01, -.02, .05]) * size, (.205 * size, .225 * size, .07 * size), rot(y=-14, z=-tilt))
        else:
            pts, w = dict(point=([(0, -.05, 0), (.045, .10, .0), (.075, .27, -.01)], [.125, .098, .012]), long=([(0, -.05, 0), (.045, .2, .0), (.085, .46, -.02)], [.062, .098, .034]),
                          droop=([(-.05, .0, 0), (.045, .015, .01), (.092, -.10, .03), (.090, -.29, .05)], [.07, .095, .118, .085]))[kind]
            out = (1, .3, .25) if kind == 'droop' else (0, 0, 1)
            line = [go(*p) for p in pts]; f = limb(line, [v * size for v in w], [v * size * .48 for v in w], out)
            push = unit(out) * .03 * size; f = f if kind == 'droop' else f.cut(limb([p + push for p in line[-len(line):]], [v * size * .60 for v in w], [v * size * .30 for v in w], out), .02)
            zone = limb([p + push for p in line], [v * size * .62 for v in w], [v * size * .5 for v in w], out)
        if kind == 'droop' and inner: zone = plane(go(0, -.24, 0), (0, 1, 0))        # a soft tip, the inside faces the cheek
        for side in (f, f.flip()): s.clay(side, color, coat, [(zone if side is f else zone.flip(), inner)] if inner else (), tag='ear')
        return f
    def tail(s, kind, color, tip=None, size=1., at=(0, .22, -.19), coat='fur', zones=()):
        """stub, long, brush, curl. It swings on the Tail bone. Keep it slim or high: a chair stands behind it."""
        s.bone('Tail', at); a = np.array(at, float); go = lambda *v: a + np.array(v, float) * size
        f = dict(stub=lambda: egg(go(0, .02, -.05), .085 * size),
                 long=lambda: limb([go(0, 0, .04), go(.06, -.03, -.14), go(.20, .08, -.20), go(.25, .27, -.17)], [.05 * size, .046 * size, .042 * size, .040 * size]),
                 brush=lambda: limb([go(0, -.02, .04), go(.12, -.02, -.12), go(.27, .10, -.16), go(.30, .33, -.12)], [.06 * size, .12 * size, .135 * size, .015 * size]),
                 curl=lambda: limb([go(0, 0, .04), go(.05, .1, -.13), go(.16, .27, -.15), go(.24, .20, -.13), (go(.18, .13, -.12))], [.05 * size, .05 * size, .045 * size, .04 * size, .03 * size]))[kind]()
        z = list(zones)
        if tip: z.append((plane(f.middle + f.size * (0, .18, 0), (0, -1, 0)), tip) if kind != 'stub' else (plane(f.middle, (0, 0, 1)), tip))
        s.clay(f, color, coat, z, tag='tail'); return f

    # ---- face
    def eyes(s, on=None, at=(.15, .93), size=.075, wide=.84, kind='button', iris='8a5a34', light=None, look=(0, 0), lid=0., droop=.5, skin=None, lash=False, spark=1., only=None):
        """Two eyes on a surface, mirrored. at: (x, y) of the left one. They blink by themselves.
        kind: button (dark and glossy, warm glow below), iris (large coloured iris), bean (plain dark), glow (screen light).
        look: (x, y) -1..1 moves the gaze. lid: 0..0.6 lowers an eyelid painted in skin; droop 1 is gentle, -1 is stern."""
        on = on or s.shape['head']; w, h = size * wide, size; light = light or mix(iris, 'ffd9a0', .45); dark = rgb('110b12'); out = []
        for k in (1, -1):
            if only and k != only: continue
            spot = land(on, [(k * at[0], at[1], 0)], (0, 0, 1))[0]; n = gradient(on, spot[None], .02)[0]; side = unit(np.array([n[0] * .55, n[1] * .25, 1.])); M = facing(side)
            c = spot; gaze = np.array([look[0] * .22, look[1] * .2])
            def low(x, y): return np.clip(.5 - .62 * y + .08 * x, 0, 1)
            def button(t, th, x, y): return mix(np.tile(dark, (len(x), 1)), mix(rgb(iris), light, step(.55, 1, low(x, y))), step(.42, .95, low(x, y)) * step(.36, .72, np.full(len(x), t)) * .92)
            def ring(t, th, x, y):
                q = mix(mix(iris, '0c0810', .5), mix(rgb(iris), light, .75), step(.1, 1, low(x, y))); return mix(q, '140c14', step(.80, .97, np.full(len(x), t)) * .85) * (.93 + .07 * np.sin(th * 14))[:, None]
            rings = dict(button=((0, .90, 6, button, 'glass'), (.90, 1, 1, lambda t, th, x, y: np.tile(mix(iris, '0c0810', .55), (len(x), 1)), 'glass')),
                         iris=((0, .47, 2, lambda t, th, x, y: np.tile(dark, (len(x), 1)), 'glass'), (.47, 1, 5, ring, (.14, .02, .07))),
                         bean=((0, 1, 5, lambda t, th, x, y: mix(np.tile(dark, (len(x), 1)), iris, step(.6, 1, low(x, y)) * .35), 'glass'),),
                         glow=((0, 1, 4, lambda t, th, x, y: mix(mix(iris, 'ffffff', .35), iris, np.full(len(x), t)), (.2, 0, .6)),))[kind]
            def close(P, c=c, M=M, side=side):
                u = np.clip((P - c) @ M[:, 0] / w, -1.15, 1.15); q = c + np.outer(u * w, M[:, 0]) + np.outer(-.30 * h + .36 * h * u * u + .04 * ((P - c) @ M[:, 1]), M[:, 1])
                q = land(on, q, side) + side * .008; return np.stack([q[:, 1], q[:, 2], np.ones(len(P))], 1)
            box = lambda a: (np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .6, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .6)
            dome = size * (.24 if kind != 'glow' else .1); s.pad(on, c, w, h, iris, 'glass', side, dome, .003, rings=rings, seg=34, lids=close, shape=box if kind == 'glow' else None)
            if kind != 'glow':
                for x, y, r, e in ((-.30, .38, .27, .5), (.30, -.34, .12, .3)):    # both lights on the same side: one sun
                    x, y = x + gaze[0], y + gaze[1]; q = land(on, c + M[:, 0] * x * w + M[:, 1] * y * h, side)[0] + side * (.0045 + dome * (1 - x * x - y * y)); nn = unit(side + M[:, 0] * x * .3 + M[:, 1] * y * .3)
                    i0 = s.count; s.bead(q, r * w * spark, 'fffdf6', (.12, 0, e), nn, .34, seg=12, shade=False); s.l[-1] = close(np.concatenate(s.v)[i0:]).astype(F)
            if lid:
                # a sheet from the lid line up over the brow, resting on the eyeball
                cut = 1 - 2 * lid; u, v = np.meshgrid(np.linspace(-1, 1, 21), np.linspace(0, 1, 7)); edge = cut + .18 * (1 - u * u) - .10 - .30 * droop * u * k; top = np.sqrt(np.clip(1.17 ** 2 - (u * 1.12) ** 2, 0, None)); x, y = u * 1.12, edge + (np.maximum(top, edge + .02) - edge) * v; x, y = x.ravel(), y.ravel()
                q = land(on, c + np.outer(x * w, M[:, 0]) + np.outer(y * h, M[:, 1]), side); up = np.clip(1 - (x * x + y * y) / 1.32, 0, 1); q = q + np.outer(.002 + dome * 1.42 * up, side); r = np.arange(6 * 21).reshape(6, 21)[:, :-1].ravel()
                N = gradient(on, q, .01) + np.outer(x * .35, M[:, 0]) + np.outer(y * .35, M[:, 1]); s.add(q, N, np.concatenate([np.stack([r, r + 1, r + 22], 1), np.stack([r, r + 22, r + 21], 1)]), skin or 'd9b38c', 'skin', shade=False)
                s.wire(q[:21], [size * .02, size * .075, size * .075, size * .02], mix(skin or 'd9b38c', '3a1c24', .72), 'skin', raw=True, shade=False)
            if lash:
                q = [land(on, c + M[:, 0] * k * w * a + M[:, 1] * h * b, side)[0] + side * (.004 + dome * .2) for a, b in ((.62, .80), (.98, .62), (1.30, .74))]; s.wire(q, [size * .10, size * .10, size * .02], '1a1018', 'satin', shade=False)
            s.sockets.append((c, size * 1.5, 0)); out.append((c, side))
        return out
    def nose(s, color='2b1a1e', at=(0, .875), size=.036, kind='button', on=None, coat='gloss'):
        """button or triangle. It sits proud of the surface with its own highlight."""
        on = on or s.shape['head']; p = land(on, [(at[0], at[1], 0)], (0, 0, 1))[0]
        f = egg(p + (0, 0, size * .15), (size * 1.25, size * .86, size * .85)) if kind == 'button' else join(.02, egg(p + (0, size * .2, size * .1), (size * 1.25, size * .62, size * .8)), egg(p + (0, -size * .35, size * .1), (size * .5, size * .5, size * .6)))
        s.clay(f, color, coat, tag='nose', tris=260); q = land(f, [p + np.array([-size * .35, size * .45, 0])], (0, .5, 1))[0]; s.bead(q, size * .2, 'fff6ee', (.15, 0, .3), (0, .5, 1), .3, seg=8); return f
    def mouth(s, kind='smile', at=(0, .81), size=.05, color='3a2028', on=None, thick=.0065, tongue='e8788a'):
        """smile, cat, open, o, flat, smirk."""
        on = on or s.shape['head']; x, y = at; w = size; P = lambda *q: [(x + a * w, y + b * w, 0) for a, b in q]; r = [thick * .55, thick, thick, thick * .55]
        if kind == 'smile': s.line(on, P((-1, .35), (-.5, -.12), (0, -.26), (.5, -.12), (1, .35)), r, color)
        elif kind == 'cat':
            for k in (-1, 1): s.line(on, P((0, .45), (k * .12, -.05), (k * .5, -.28), (k * .95, .12)), r, color)
        elif kind == 'flat': s.line(on, P((-.8, 0), (0, -.04), (.8, 0)), r, color)
        elif kind == 'smirk': s.line(on, P((-.7, -.1), (0, -.2), (.6, -.02), (1.05, .42)), r, color)
        elif kind == 'o': s.pad(on, (x, y, 0), w * .42, w * .5, lambda t, th, a, b: mix(np.tile(rgb(color), (len(a), 1)), tongue, step(.0, .8, -b) * .5), 'satin', dome=.001)
        else:
            cup = lambda a: (np.cos(a), np.where(np.sin(a) > 0, np.sin(a) * .28, np.sin(a)))
            s.pad(on, (x, y, 0), w * .9, w * .85, lambda t, th, a, b: mix(np.tile(rgb(color), (len(a), 1)), tongue, step(.38, .62, -b)), 'satin', dome=.001, lift=.003, rings=((0, 1, 6),), shape=cup, seg=36)
    def cheeks(s, color='f2908a', at=(.255, .845), size=(.042, .027), on=None):
        for k in (1, -1): s.pad(on or s.shape['head'], (k * at[0], at[1], 0), *size, color, 'skin', side=(k * .45, 0, 1), dome=.005, lift=.0015)
    def brows(s, color, at=(.15, 1.035), size=.045, tilt=8, thick=.011, on=None):
        for k in (1, -1):
            c, d = math.cos(math.radians(tilt)), math.sin(math.radians(tilt)); on_ = on or s.shape['head']
            s.line(on_, [(k * (at[0] + a * size * c), at[1] + b * size + a * size * d, 0) for a, b in ((-1, 0), (0, .22), (1, 0))], [thick * .5, thick, thick * .5], color, 'fur', lift=.002)
    def spots(s, on, places, color, coat='fur', side=(0, 0, 1), dome=.003):
        """places: [(x, y, radius) or (x, y, radius, squash)], seen from side."""
        for x, y, r, *q in places: s.pad(on, (x, y, 0) if abs(side[0]) < .7 else (0, y, x), r, r * (q[0] if q else 1), color, coat, side, dome, .0015, seg=22)
    def wear(s, name, main=None, accent=None, **fit):
        from .wear import wear
        return wear(s, name, main, accent, **fit)
