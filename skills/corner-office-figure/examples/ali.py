"""阿栗 Ali: a steady, slightly smug squirrel archivist with a big curled tail and a teal archive satchel. Sends out a bouncing Acorn courier to label and file scattered pieces."""
from figurekit import *

CAST = dict(
    lead=dict(id='ali-squirrel', name=dict(zh='阿栗', en='Ali'), height=2.18, color='#9a5528'),
    helper=dict(id='ali-acorn', name=dict(zh='小橡果', en='Acorn'), height=.98, color='#1b8b7f'),
    skill=dict(
        motion='drum',
        name=dict(zh='橡果归档', en='Acorn sort'),
        steps=dict(
            zh=['抱起散落', '弹跳落地', '贴好标签', '滚回书架', '码得整齐'],
            en=['Gather loose', 'Bounce down', 'Label each', 'Roll back', 'All filed'],
        ),
    ),
    desk='books',
    seat='ring',
    stage=dict(ink='#4a2512', rim='#f2be42', floor='#efe4d6', paper='#b89070', glow='#fff6e2'),
)

BROWN = '9a5528'
BROWN_HI = 'be723a'
DARK = '562b12'
CREAM = 'f4dcba'
PINK = 'e8a48c'
TEAL = '18877b'
TEAL_HI = '34b0a0'
GOLD = 'e8a832'
TAB_RED = 'dc5542'
TAB_YEL = 'f2be42'
ACORN = 'c27a38'
PAPER = 'fff4de'


def lead(f):
    # Plump, steady squirrel torso with cream belly
    f.body(BROWN, wide=1.06, tall=.98, deep=1.02, belly=CREAM)
    f.legs(BROWN, foot=DARK, sole='3a1c0c', size=1.06)
    # Place arms slightly higher and forward so the left paw stays cleanly in front of the hip satchel
    f.arms(BROWN, paw=CREAM, at=(.24, .56, .06), reach=(.05, -.14, .18), thick=.078)

    # Big lush squirrel tail sweeping OUT to the figure's left (x > 0) so the iconic S-curve
    # reads loudly from the front, 3/4, and silhouette views!
    f.bone('Tail', (.02, .24, -.16), 'Hull')
    tail_pts = [
        (.02, .22, -.14),
        (.16, .28, -.28),
        (.36, .48, -.38),
        (.48, .78, -.40),
        (.48, 1.08, -.34),
        (.39, 1.24, -.24),
        (.30, 1.15, -.18),
    ]
    tail_r = [.105, .170, .235, .255, .225, .165, .095]
    # Gentle plush fluff rather than ribbed horizontal grooves
    fur_bump = lambda p: .009 * (
        np.sin(p[:, 0] * 18 + p[:, 1] * 22) * np.cos(p[:, 2] * 18)
        + .45 * np.sin(p[:, 1] * 34 - p[:, 0] * 14)
    )
    tail_shape = limb(tail_pts, tail_r, n=32).bump(fur_bump, .014)
    # Smooth color gradient along the tail: dark root, rich warm brown middle, lighter cream front belly curve
    cream_inner = egg((.34, .76, -.16), (.22, .42, .16))
    tail_paint = dusted(
        fade((.20, DARK), (.50, BROWN), (1.05, BROWN_HI)),
        CREAM,
        lambda p: step(.24, .06, np.linalg.norm((p - np.array([.33, .76, -.18])) / np.array([.9, 1.5, .7]), axis=1)),
        .65,
    )
    tail_paint = dusted(
        tail_paint,
        DARK,
        lambda p: step(1.12, 1.28, p[:, 1]) * step(-.14, -.30, p[:, 2]),
        .8,
    )
    f.clay(tail_shape, tail_paint, 'fur', tag='tail', tris=6000)

    # Oversized teal archive satchel on figure's left hip, shifted back slightly so the left paw never clips it
    f.use('Hull')
    n = unit((.66, .75, 0))
    slab = lambda p: np.abs(p @ n.astype(F) - .305) - .026
    f.clay(
        wrap(egg((0, .40, .01), (.285, .295, .240)), Field(slab, (-.5, .2, -.5), (.5, .7, .5)), .020),
        TEAL,
        'cloth',
        tag='strap',
    )
    b = np.array([.320, .285, -.085])
    T = rot(y=62, z=-6)
    f.clay(block(b, (.135, .135, .058), .028, T), TEAL, 'cloth', tag='satchel')
    # Cream paper sheets + colored index tabs peeking up cleanly from the satchel
    f.clay(block(b + T @ np.array([0, .148, -.004]), (.108, .056, .026), .008, T), PAPER, 'cloth', tag='pages')
    f.clay(block(b + T @ np.array([-.048, .202, -.004]), (.030, .028, .010), .005, T), TAB_RED, 'cloth', tag='tab_r')
    f.clay(block(b + T @ np.array([.035, .202, -.004]), (.030, .028, .010), .005, T), TAB_YEL, 'cloth', tag='tab_y')
    # Flap and gold brass clasp
    f.clay(block(b + T @ np.array([0, .035, .018]), (.142, .068, .054), .028, T), TEAL_HI, 'cloth', tag='flap')
    clasp_pos = b + T @ np.array([0, -.022, .072])
    f.bead(clasp_pos, .026, GOLD, 'metal', T @ np.array([0, 0, 1.0]))

    # Head with full squirrel cheeks and one smooth blended cream muzzle
    muzzle = join(
        .08,
        egg((0, .805, .28), (.245, .135, .225)),
        egg((.185, .825, .20), (.165, .115, .165)),
        egg((-.185, .825, .20), (.165, .115, .165)),
    )
    f.head(
        fade((.68, BROWN), (1.02, BROWN), (1.28, BROWN_HI)),
        wide=1.03,
        tall=.96,
        deep=.97,
        jowl=.92,
        zones=[(muzzle, CREAM)],
    )

    # Tall pointed squirrel ears with soft rounded fluffy dark tufts
    f.use('Face')
    for k in (1, -1):
        base = (k * .24, 1.15, -.02)
        mid = (k * .29, 1.32, -.01)
        tip = (k * .30, 1.43, .005)
        ear = limb([base, mid, tip], [.108, .086, .048], n=14)
        inner_cut = egg((k * .26, 1.27, .075), (.062, .112, .048))
        f.clay(ear.cut(inner_cut, .018), BROWN, 'fur', zones=[(egg((k * .26, 1.27, .045), (.058, .105, .042)), PINK)], tag='ear')
        tuft = limb([(k * .30, 1.40, .005), (k * .315, 1.48, .008), (k * .305, 1.54, -.005)], [.048, .036, .018], n=10)
        f.clay(tuft, DARK, 'fur', tag='tuft')

    # Steady, slightly smug face: calm half-lidded gaze, subtle confident smirk, tidy brows
    f.eyes(at=(.158, .935), size=.070, kind='iris', iris='4d2b16', light='f7cf86', lid=.20, droop=.15, skin='8c4c24')
    f.brows(DARK, at=(.162, 1.045), size=.036, tilt=-6, thick=.010)
    f.nose('3b1c0e', kind='triangle', size=.030)
    f.mouth('smirk', at=(0, .810), size=.062, color='4a2210')
    f.cheeks(PINK, at=(.275, .845), size=(.045, .028))

    # Teal scarf with gold trim & dark bronze round glasses
    f.wear('scarf', TEAL, GOLD, size=1.02)
    f.wear('glasses', '5e3818', GOLD, size=1.02)


def helper(f):
    # Compact grounded Acorn courier with archive label band and teal bookmark flag
    f.bone('Hull', (0, .33, 0))

    # Plump acorn nut body, lowered slightly so short legs connect smoothly into boots
    nut = join(
        .08,
        egg((0, .42, 0), (.310, .275, .290)),
        cone((0, .13, 0), .090, .235, .20),
    ).above(.12, .03)
    label_band = Field(lambda p: np.abs(p[:, 1] - .265) - .054, [-9] * 3, [9] * 3, fine=.03)
    f.shape['head'] = f.shape['body'] = f.clay(
        nut,
        fade((.12, '8c4f20'), (.38, ACORN), (.65, 'd9954c')),
        'satin',
        zones=[(label_band, PAPER)],
        tag='nut',
        tris=4800,
    )

    # Crisp teal archive stamp emblem lying flush on the curved white label band (front-left)
    st_dir = unit((.42, -.34, .84))
    stamp_pos = land(nut, [(.11, .265, .05)], st_dir)[0]
    f.clay(
        block(stamp_pos - st_dir * .002, (.040, .032, .016), .008, facing(st_dir)),
        TEAL,
        'cloth',
        tag='stamp',
    )
    f.bead(stamp_pos + st_dir * .014, .010, GOLD, 'metal', st_dir)

    # Awake cheerful face cleanly on the warm acorn skin above the white band
    f.eyes(at=(.118, .460), size=.060, iris='3d2414', light='f7d894')
    f.mouth('smile', at=(0, .372), size=.044, color='5a2f1a')
    f.cheeks(PINK, at=(.208, .395), size=(.034, .022))

    # Wide dark-brown acorn cap with subtle dimpled crosshatch and smooth rolled rim
    cap_dimple = lambda p: .006 * np.cos((p[:, 0] + p[:, 2]) * 42) * np.cos((p[:, 0] - p[:, 2]) * 42) * step(.60, .68, p[:, 1])
    cap_rim = hoop((0, .575, 0), .315, .048)
    cap_dome = egg((0, .625, 0), (.345, .205, .330)).above(.555, .02)
    cap = join(.03, cap_dome, cap_rim).bump(cap_dimple, .010)
    f.clay(cap, fade((.55, '3e1d0b'), (.70, DARK), (.86, '723d1d')), 'clay', tag='cap', tris=3600)

    # Curved twig stem on top (Crest)
    f.bone('Crest', (0, .81, 0), 'Hull')
    f.wire([(0, .79, 0), (.02, .90, -.01), (.08, .99, -.02), (.13, 1.01, -.02)], [.042, .034, .028, .022], '4a2510', 'wood', n=14, sides=8)

    # Crisp teal bookmark / archive flag sticking out cleanly from under the cap rim (Pennant)
    f.bone('Pennant', (.26, .58, .02), 'Hull')
    flag_rot = rot(y=12, z=16)
    f.clay(block((.39, .62, .03), (.125, .062, .022), .012, flag_rot), TEAL, 'cloth', tag='flag')
    f.bead((.465, .645, .052), .020, GOLD, 'metal', (0, 0, 1))

    # Grounded stubby legs connecting nut body smoothly into rounded teal boots
    for k in f.sides('Foot', (.115, .19, 0)):
        f.clay(limb([(k * .115, .22, 0), (k * .125, .13, .01), (k * .125, .07, .02)], [.056, .048, .048]), DARK, 'cloth', tag='leg')
        f.clay(egg((k * .125, .052, .042), (.084, .054, .118)).above(.003, .012), TEAL, 'cloth', tag='boot')

    # Compact sturdy teal arms tucked slightly closer to the body
    for k in f.sides('Paw', (.285, .40, .02)):
        f.clay(limb([(k * .28, .41, .02), (k * .345, .38, .06), (k * .375, .43, .11)], [.044, .042, .052]), TEAL, 'cloth', tag='arm')
