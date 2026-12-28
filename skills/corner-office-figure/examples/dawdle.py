"""慢慢 Dawdle: a snail whose shell is a mailbox. The snail takes its time, the letters have running shoes."""
from figurekit import *

CAST = dict(
    lead=dict(id='maker-dawdle', name=dict(zh='慢慢', en='Dawdle'), height=2.28, color='#cf4a5f'),
    helper=dict(id='call-dash', name=dict(zh='飞毛腿', en='Dash'), height=.98, color='#fff0d2'),
    skill=dict(motion='paper', name=dict(zh='慢递快跑', en='Snail mail express'),
               steps=dict(zh=['盖上邮戳', '投出一封信', '撒腿就跑', '折好回信', '升起小旗'], en=['Stamp it', 'Post a letter', 'Off it runs', 'Fold the reply', 'Flag up'])),
    desk='parcel', seat='lily', stage=dict(ink='#5a2740', rim='#f3b95a', floor='#f3e6dc', paper='#c98a96', glow='#fff2dc'))

SKIN, DEEP, SHELL, CREAM, BAG, GOLD = 'f49c55', 'df7f42', 'cf3f58', 'ffeccb', '1f938d', 'eeb540'


def lead(f):
    f.bone('Hull', (0, .34, 0))
    # one soft body that flows into its foot
    frill = lambda p: .016 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 11) * step(.13, .03, p[:, 1])
    trunk = join(.12, egg((0, .40, .02), (.235, .30, .205)), egg((0, .10, .05), (.315, .105, .30)), egg((0, .09, -.20), (.21, .085, .26)))
    body = trunk.above(.002, .025).bump(frill, .02)
    f.shape['body'] = body
    f.clay(body, fade((.0, 'd6763a'), (.18, SKIN), (.7, 'f8b066')), 'skin', zones=[(egg((0, .34, .30), (.150, .27, .24)), CREAM)], tag='body')
    f.arms(SKIN, at=(.205, .545, .04), reach=(.085, -.17, .17), thick=.070, coat='skin')
    head = f.head(fade((.65, 'e78a44'), (.95, SKIN), (1.25, 'f8b36a')), wide=.93, tall=.96, jowl=.62, coat='skin')
    f.eyes(at=(.155, .945), size=.074, iris='6a3a30', light='f0a860', lid=.16, droop=.8, skin='ee9650')
    f.mouth('smile', at=(0, .822), size=.058, color='7a3a34'); f.cheeks('f07f78', at=(.262, .850), size=(.048, .031))
    # feelers
    f.bone('Crest', (0, 1.20, .02), 'Face')
    for k, tip in ((1, (.250, 1.445, .05)), (-1, (-.215, 1.49, .05))):
        f.clay(limb([(k * .115, 1.17, .04), (k * .150, 1.31, .055), tip], [.050, .036, .030]), fade((1.2, SKIN), (1.55, DEEP)), 'skin', tag='feeler')
        f.clay(egg(tip, .072), SHELL, 'satin', tag='bulb'); f.bead(np.array(tip) + (-.022, .026, .055), .015, 'ffe9e4', (.15, 0, .3))
    # the shell: a rolled spiral, turned so its good side shows from the front
    f.use('Hull')
    at, look, R, pitch = np.array([.115, .755, -.315], F), unit((.42, .08, .80)), .500, .150
    M = facing(look).astype(F)
    def polar(p):
        q = (p - at) @ M; return np.hypot(q[:, 0], q[:, 1]), np.arctan2(q[:, 1], q[:, 0]), q[:, 2]
    def coil(p):
        r, a, _ = polar(p); s = r / pitch - a / (2 * pi); return np.abs(s - np.floor(s) - .5) * 2      # 1 in the groove, 0 on the crest
    shell = egg(at, (R, R, .215), facing(look)).bump(lambda p: .017 * np.cos(pi * coil(p)), .02)
    band = Field(lambda p: (.76 - coil(p)) * pitch * .5, [-9] * 3, [9] * 3, fine=.036)
    f.clay(shell, fade((.28, 'a92c49'), (.66, SHELL), (1.05, 'e56370')), 'gloss', zones=[(band, CREAM)], tag='shell', tris=6000)
    # mailbox: a slot with a letter in it, and the little flag
    top = at + np.array([0, R - .01, 0], F)
    f.clay(block(top + (0, .012, 0), (.135, .034, .085), .02, facing(look)), GOLD, 'metal', tag='slot')
    f.clay(block(top + (0, .075, 0), (.098, .085, .012), .006, facing(look) @ rot(z=7)), 'fff8ea', 'cloth', tag='letter')
    c = top + np.array([0, .105, 0]) + look * .013; f.clay(plate(outline(heart(.030)), c, .016, .006, look), 'e0483f', 'satin', tag='seal')
    side = at + M[:, 0] * (R * .80) + M[:, 1] * (R * .52)
    f.bone('Pennant', side, 'Hull')
    f.wire([side, side + (0, .30, 0)], .015, GOLD, 'metal', 4); f.bead(side + (0, .30, 0), .024, GOLD, 'metal', (0, 1, 0), 1)
    f.clay(block(side + M[:, 0] * .085 + (0, .235, 0), (.085, .052, .013), .010, facing(look)), BAG, 'cloth', tag='flag')
    # post bag on a strap
    f.use('Hull')
    n = unit((-.66, .75, 0)); slab = lambda p: np.abs(p @ n.astype(F) - .300) - .026
    f.clay(wrap(egg((0, .40, .02), (.240, .315, .212)), Field(slab, (-.5, .2, -.5), (.5, .7, .5)), .020), BAG, 'cloth', tag='strap')
    b = np.array([-.275, .285, .085]); T = rot(y=-38, z=4)
    f.clay(block(b, (.118, .092, .052), .034, T), '1b837e', 'cloth', tag='bag')
    f.clay(block(b + T @ np.array([0, .030, .014]), (.124, .066, .050), .036, T), '2faea5', 'cloth', tag='flap'); q = b + T @ np.array([0, -.018, .064]); f.bead(q, .020, GOLD, 'metal', T @ np.array([0, 0, 1.]))


def helper(f):
    PAPER, RED, BLUE = 'fff1d6', 'e2503f', '3d74bd'
    W, H, c = .335, .235, np.array([0, .63, 0], F)
    f.bone('Hull', (0, .56, 0))
    sheet = block(c, (W, H, .072), .042).bump(lambda p: .016 * step(.30, .0, np.hypot((p[:, 0]) / 1.3, p[:, 1] - c[1])), .02)
    # airmail stripes around the rim
    rim = lambda p: .040 - np.minimum(W - np.abs(p[:, 0]), H - np.abs(p[:, 1] - c[1]))
    wave = lambda p, o: np.abs(((p[:, 0] + p[:, 1]) / .20 + o) % 1 - .5) * .20 - .033
    stripe = lambda o: Field(lambda p: np.maximum(-rim(p), wave(p, o)), [-9] * 3, [9] * 3, fine=.05)
    # the flap: two pressed lines to the seal
    away = lambda p: np.where(p[:, 2] > 0, np.minimum(*[np.abs((p[:, 1] - (c[1] - .005)) * .82 - k * p[:, 0] * .57) for k in (1, -1)]) + 9 * (p[:, 1] < c[1] - .01), 9)
    sheet = sheet.bump(lambda p: -.007 * np.exp(-(away(p) / .009) ** 2), .01)
    f.shape['head'] = f.shape['body'] = f.clay(sheet, fade((.40, 'f3d9ae'), (.62, PAPER), (.86, 'fffaf0')), 'cloth', zones=[(stripe(0), RED), (stripe(.5), BLUE)], tag='envelope', h=.0062, tris=900)
    f.eyes(at=(.150, .615), size=.062, iris='3f3a5c', light='9db4e8'); f.brows('8a6a50', at=(.150, .722), size=.032, tilt=14, thick=.009)
    p = land(sheet, [(0, c[1] - .012, 0)], (0, 0, 1))[0]; f.clay(plate(outline(heart(.058)), p + (0, .004, .010), .034, .014), RED, 'gloss', tag='seal')
    f.mouth('open', at=(0, .528), size=.036, color='6a2a2a'); f.cheeks('f59a86', at=(.225, .550), size=(.030, .020))
    # stamp and address on the back
    b = land(sheet, [(-.205, .73, 0)], (0, 0, -1))[0]; f.clay(block(b, (.058, .068, .008), .005), '7fc6b6', 'cloth', tag='stamp'); f.pad(block(b, (.058, .068, .008), .005), b, .034, .034, 'cf3f58', 'cloth', (0, 0, -1), .003)
    for y, w in ((.66, .14), (.605, .18), (.55, .11)): f.line(sheet, [(.16, y, 0), (.16 - w, y, 0)], .006, 'c9a47a', 'cloth', (0, 0, -1))
    # quick legs and running shoes
    for k in f.sides('Foot', (.125, .42, 0)):
        f.clay(limb([(k * .125, .43, 0), (k * .135, .27, .025), (k * .130, .12, -.005)], .034), BLUE, 'cloth', tag='leg'); f.clay(hoop((k * .130, .135, -.003), .037, .017), 'ffffff', 'cloth', tag='sock')
        shoe = join(.03, egg((k * .135, .070, .055), (.070, .058, .115)), egg((k * .131, .095, -.015), (.058, .062, .060)))
        f.clay(shoe.above(.030, .01), RED, 'satin', zones=[(egg((k * .135, .06, .155), (.07, .045, .05)), 'fff8ea')], tag='shoe'); f.clay(egg((k * .135, .034, .045), (.080, .034, .130)).above(.004, .01).below(.042, .01), 'fffaf0', 'cloth', tag='sole')
        for i in (0, 1): f.line(shoe, [(k * .135 - .030, .10, .065 + i * .028), (k * .135 + .030, .10, .065 + i * .028)], .007, 'fffaf0', 'cloth', (0, 1, .3))
    for k in f.sides('Paw', (.325, .62, 0)):
        a = np.array([k * .325, .62, 0]); f.clay(limb([a, a + (k * .075, -.045, .02), a + (k * .115, .03, .06)], .026), BLUE, 'cloth', tag='arm'); f.clay(egg(a + (k * .120, .050, .065), (.046, .050, .044)), 'fffaf0', 'cloth', tag='glove')
