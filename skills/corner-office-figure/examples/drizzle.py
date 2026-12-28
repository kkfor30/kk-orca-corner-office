"""小雨 Drizzle: an elephant in a yellow rain cape. One drop from the trunk and a bean sprouts out of the puddle."""
from figurekit import *

CAST = dict(
    lead=dict(id='maker-drizzle', name=dict(zh='小雨', en='Drizzle'), height=2.12, color='#8ea9cb', emitter='Spout'),
    helper=dict(id='call-sprout', name=dict(zh='豆苗', en='Sprout'), height=1.02, color='#a5cf62'),
    skill=dict(motion='ink', name=dict(zh='一滴发芽', en='Just add water'),
               steps=dict(zh=['吸一口水', '滴下一滴', '破土发芽', '缩回种子', '等下一场雨'], en=['Take a sip', 'Let one drop fall', 'Up comes a sprout', 'Back to a seed', 'Wait for rain'])),
    desk='books', seat='lily', stage=dict(ink='#2c4a63', rim='#f4c04a', floor='#dfeae6', paper='#83a9bd', glow='#fff6d8'))

SKIN, PALE, PINK, RAIN, BUTTON = '7f9fca', 'd3e0ee', 'f2938d', 'f7b41f', 'd9583c'


def lead(f):
    body = f.body(SKIN, wide=1.04, belly=PALE)
    f.legs(SKIN, foot=RAIN, size=1.08)
    f.arms(SKIN, paw=PALE, at=(.235, .56, .04), reach=(.085, -.205, .15), thick=.083)
    f.tail('long', SKIN, tip='5c7396', size=.62, at=(0, .27, -.20))
    # rain cape: a flared shell over the shoulders
    f.use('Hull')
    bell = join(.05, egg((0, .56, .0), (.27, .15, .235)), egg((0, .44, .0), (.335, .16, .29)))
    hem = lambda p: .012 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 7)
    f.clay(wrap(bell, block((0, .575, 0), (.5, .135, .5), .01).bump(lambda p: hem(p), .03), .024), RAIN, 'cloth', tag='cape')
    for y in (.575, .50):
        p = land(bell, [(0, y, 0)], (0, 0, 1))[0]; f.bead(p + (0, 0, .024), .024, BUTTON, 'gloss')
    # head, ears, trunk
    head = f.head(SKIN, wide=.94, tall=1.0, jowl=.30)
    f.ears('fan', SKIN, inner=PINK, at=(.29, .99, -.05), size=1.02, tilt=4)
    f.eyes(at=(.175, .955), size=.070, iris='6b4a34', light='f3b778')
    f.brows('6f89ad', at=(.175, 1.062), size=.034, tilt=-6, thick=.010)
    f.cheeks(PINK, at=(.262, .862), size=(.043, .028))
    for k in (1, -1): f.clay(limb([(k * .098, .85, .27), (k * .125, .80, .345), (k * .135, .785, .39)], [.030, .025, .010]), 'fff6e6', 'satin', tag='tusk')
    f.bone('Crest', (0, .90, .26), 'Face')
    path = [(0, .93, .24), (0, .865, .365), (.0, .74, .425), (.045, .635, .46), (.145, .605, .50), (.215, .665, .515)]
    rings = lambda p: -.0045 * np.exp(-((((.90 - p[:, 1]) % .052) - .026) / .008) ** 2) * step(.90, .84, p[:, 1]) * step(.60, .66, p[:, 1])
    trunk = limb(path, [.105, .092, .076, .066, .060, .064], n=22)
    tip = np.array(path[-1]); up = unit(np.array(path[-1]) - np.array(path[-2]))
    f.clay(trunk.cut(egg(tip + up * .062, .040), .02).bump(rings, .01), dusted(SKIN, PINK, lambda p: step(.10, .03, np.linalg.norm(p - tip, axis=1)), .5), zones=[(egg(tip + up * .066, .046), PINK)], tag='trunk')
    # the drop it is about to let go
    f.bone('Spout', tip + up * .16, 'Crest')
    d = tip + up * .165 + np.array([.0, .012, 0])
    drop = join(.03, egg(d, .056), limb([d, d + (0, .055, 0), d + (0, .105, 0)], [.05, .028, .004]))
    f.clay(drop, fade((d[1] - .05, '2f8fc9'), (d[1] + .02, '69c8ea'), (d[1] + .1, 'c9f1fb')), (.14, .02, .18), tag='drop'); f.bead(d + (-.018, .012, .05), .014, 'ffffff', (.1, 0, .5))
    # sou'wester: a dome with a brim that dips behind
    f.use('Face')
    f.clay(egg((0, 1.17, -.02), (.255, .165, .245)).above(1.165, .02).seam(plane((0, 0, -.02), (1, 0, 0)), .006, .010), RAIN, 'cloth', tag='hat')
    def brim(p):
        q = p - np.array([0, 1.195, -.03], F); r = np.hypot(q[:, 0], q[:, 2] * np.where(q[:, 2] < 0, .84, 1.06)); drop_ = .05 * step(.2, .42, r) + .07 * step(.05, .42, -q[:, 2]) - .02 * step(.2, .4, q[:, 2])
        a = np.abs(q[:, 1] + drop_) - .017 + .012; b = r - .385 + .012; return np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - .012
    f.clay(Field(brim, (-.42, 1.02, -.52), (.42, 1.28, .42)).cut(egg((0, 1.13, -.02), (.22, .2, .21)), .01), RAIN, 'cloth', tag='brim')
    f.clay(wrap(egg((0, 1.17, -.02), (.255, .165, .245)), block((0, 1.222, 0), (.4, .020, .4), .006), .012), BUTTON, 'cloth', tag='ribbon')


def helper(f):
    # a flowerpot for trousers
    f.bone('Hull', (0, .30, 0))
    pot = join(.02, cone((0, .07, 0), .160, .222, .33), hoop((0, .375, 0), .222, .040)).cut(egg((0, .46, 0), (.21, .10, .21)), .015)
    f.clay(pot, fade((.07, 'b9583a'), (.30, 'd9784f'), (.42, 'eb9a6d')), 'clay', zones=[(Field(lambda p: np.abs(p[:, 1] - .225 - .022 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 9)) - .013, [-9] * 3, [9] * 3, fine=.026), 'fbe6c8')], tag='pot')
    f.clay(egg((0, .385, 0), (.205, .045, .205)).ruffle(.012, 22), '5b3a2e', tag='soil', tris=500)
    for k in f.sides('Foot', (.085, .12, .0)): f.clay(egg((k * .092, .045, .035), (.070, .046, .092)).above(.002, .012), 'b9583a', 'clay', tag='foot')
    # the bean itself
    f.bone('Face', (0, .42, 0))
    bean = join(.08, egg((0, .59, 0), (.252, .205, .212)), egg((.02, .69, -.01), (.205, .135, .175)))
    f.shape['head'] = f.clay(bean, fade((.40, '86b53a'), (.55, 'a9d24f'), (.80, 'cfe57a')), 'skin', tag='bean')
    f.eyes(at=(.095, .60), size=.056, iris='4b5a26', light='d9e07a')
    f.mouth('open', at=(0, .528), size=.036, color='5a2f2a'); f.cheeks('f59a86', at=(.165, .545), size=(.030, .020))
    # two seed leaves
    f.bone('Crest', (.03, .82, 0), 'Face')
    f.wire([(.028, .80, 0), (.034, .87, 0), (.03, .91, 0)], [.030, .024, .022], '86b84c', 'skin', 8)
    a = np.array([.03, .90, 0])
    for tip, w, face in (((.40, 1.11, .03), .125, (-.3, .5, .8)), ((-.27, 1.17, .03), .105, (.3, .45, .8))):
        f.clay(leaf(a, tip, w, .040, face, bend=.10, belly=.55, point=.6), fade((.88, '3f8c3a'), (1.02, '5fb043'), (1.18, '93d45c')), 'skin', tag='leaf')
    # leaf hands
    for k in f.sides('Paw', (.225, .50, .03)): f.clay(leaf((k * .215, .50, .03), (k * .395, .60, .06), .055, .030, (-k * .3, .5, .8), point=.7), fade((.48, '4f9a3f'), (.60, '8fcd58')), 'skin', tag='hand')
