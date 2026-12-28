"""毛线团 Skein: a cat in a scarf who throws a line, and the ball of yarn on the other end. The short one to copy from."""
from figurekit import *

CAST = dict(
    lead=dict(id='my-cat', name=dict(zh='橘子酱', en='Marmalade'), height=2.15, color='#e9a24a'),
    helper=dict(id='my-yarn', name=dict(zh='毛线团', en='Skein'), height=.95, color='#5b8fd6'),
    skill=dict(motion='thread', name=dict(zh='抛出线头', en='Loose end'),
               steps=dict(zh=['捏住线头', '抛出去', '滚到位', '一圈圈绕回', '团好'], en=['Pinch the end', 'Throw it', 'Roll into place', 'Wind it back', 'All tidy'])),
    desk='books', seat='lounge')

FUR, CREAM, PINK, YARN = 'e89a3e', 'fff0d8', 'f2a39a', '4f86d2'


def lead(f):
    f.body(FUR, belly=CREAM)
    f.legs(FUR, foot=CREAM, sole=PINK)
    f.arms(FUR, paw=CREAM)
    muzzle = egg((0, .80, .30), (.21, .13, .20))
    stripes = [block((x, 1.24, .10), (.020, h, .30), .015, rot(z=-x * 60)) for x, h in ((0, .11), (.085, .08), (-.085, .08))]
    f.head(FUR, zones=[(muzzle, CREAM), *[(s, 'b86a22') for s in stripes]])        # a zone paints whatever lies inside a shape
    f.ears('point', FUR, inner=PINK)
    f.eyes(kind='iris', iris='4c8f55')
    f.nose('e07a72', kind='triangle', size=.028); f.mouth('cat', at=(0, .815)); f.cheeks(PINK)
    f.tail('long', FUR, tip=CREAM)
    f.wear('scarf', YARN, CREAM)


def helper(f):
    f.bone('Hull', (0, .38, 0)); c = np.array([0, .41, 0], F)
    # one ball; three bundles of thread that cross it, pressed in as soft grooves
    way = [unit(v).astype(F) for v in ((.25, 1, .15), (1, .35, .3), (-.8, .5, .6))]
    def wound(p):
        q = p - c; d = np.stack([q @ w for w in way], 1); k = np.abs(d).argmin(1)          # each spot belongs to the nearest bundle
        return .008 * np.cos(np.take_along_axis(d, k[:, None], 1)[:, 0] * 2 * pi / .062)
    ball = egg(c, .33); f.shape['head'] = f.shape['body'] = ball
    f.clay(ball.bump(wound, .01), fade((.08, '3a66ad'), (.40, YARN), (.75, '86b4ee')), 'cloth', tag='ball', tris=5200)
    face = ball.grow(.008); f.eyes(on=face, at=(.110, .45), size=.066); f.mouth('open', at=(0, .355), size=.040, on=face); f.cheeks(PINK, at=(.195, .37), size=(.034, .022), on=face)
    for k in f.sides('Foot', (.12, .16, 0)): f.clay(egg((k * .125, .050, .045), (.080, .052, .110)).above(.003, .012), CREAM, 'cloth', tag='sock')
    for k in f.sides('Paw', (.29, .41, .05)): f.clay(limb([(k * .29, .41, .05), (k * .38, .38, .10), (k * .43, .45, .15)], [.034, .034, .050]), '3f73bd', 'cloth', tag='arm')
    # the loose end, a curl on top that swings; the thread motion ties its line to the bone called Thread
    f.bone('Crest', (.03, .72, 0)); end = (.30, .93, .02)
    f.wire([(.0, .68, 0), (.02, .84, 0), (.10, .95, .0), (.21, .96, .02), end], .028, YARN, 'cloth', n=30, sides=9); f.bone('Thread', end, 'Crest')
