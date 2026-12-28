"""守夜 Nightwatch: an anglerfish sends a winged bell from its light."""
from figurekit import *

CAST = dict(
    lead=dict(id='maker-nightwatch', name=dict(zh='守夜', en='Nightwatch'), height=2.43,
              color='#22647c', emitter='Beacon'),
    helper=dict(id='call-wake-bell', name=dict(zh='响叮当', en='Ting'), height=1.02, color='#ffa428'),
    skill=dict(motion='sonar', name=dict(zh='摇灯唤醒', en='Wake-up call'),
               steps=dict(zh=['抬头探灯', '灯下飞出铃', '振铃叫醒', '循光飞回', '继续值夜'],
                          en=['Lift the light', 'Bell takes off', 'Ring the alarm', 'Follow the light', 'Back on watch'])),
    desk='server', seat='lily',
    stage=dict(ink='#15354e', rim='#ffb234', floor='#c5e4e5', paper='#428998', glow='#fff0b4'))

DEEP, REEF, MINT, MILK = '153555', '126581', '63d8c5', 'fff1d4'
GOLD, HONEY, INK = 'ffab16', 'e3670a', '17263e'


def lead(f):
    f.body(REEF, wide=1.09, belly=MILK)
    f.legs(DEEP, foot=REEF, size=1.05)
    f.arms(REEF, paw=MINT, at=(.228,.548,.046), reach=(.045,-.224,.161), thick=.086)
    # A sideways fluke, visible above the low stool.
    f.bone('Tail', (0,.31,-.165))
    fork = join(.035, limb([(0,.31,-.16),(0,.31,-.32),(.02,.36,-.44)], [.083,.069,.045]),
                *[limb([(.01,.34,-.39),(.105*k,.397,-.44),(.167*k,.46,-.45)],
                       [.054,.082,.026],[.035,.047,.019],(0,.55,1)) for k in (-1,1)])
    f.clay(fork, REEF, zones=[(plane((0,.416,0),(0,-1,0)),MINT)], tag='fluke', tris=1150)
    # A pale scalloped face mask on a single round head.
    mask = join(.045, egg((0,.785,.148),(.433,.213,.36)),
                *[egg((k*.17,.902,.234),(.186,.176,.238)) for k in (-1,1)])
    head = f.head(fade((.68,REEF),(.98,DEEP),(1.30,REEF)), wide=1.18, tall=1.04, jowl=.92,
                  zones=[(mask,MILK)])
    f.eyes(at=(.173,.934), size=.087, wide=.93, lid=.225, droop=.53, skin='edcf9e', iris='275669', light=MINT)
    f.mouth('smile', at=(0,.84), size=.073, color=INK, thick=.0085)
    f.cheeks('ffad5d', at=(.283,.862), size=(.042,.021))
    for k in (-1,1):
        fin = join(.019, *[egg((k*x,y,-.055),(a,b,.055),rot(z=k*t))
                           for x,y,a,b,t in ((.465,1.004,.153,.066,38),(.479,.93,.136,.062,7),(.459,.868,.108,.051,-23))])
        f.clay(fin, fade((.78,REEF),(.96,'21959f'),(1.09,MINT)), 'satin', tag='fin', tris=1450)
        f.spots(head, [(k*.238,1.121,.028),(k*.302,1.076,.016)], MINT)
    # A living lure arches over the face. The bell leaves from the lower edge of the light.
    f.bone('Bulb', (0,1.215,0), 'Face')
    f.wire([(0,1.2,0),(.016,1.418,.038),(-.07,1.573,.153),(-.232,1.609,.293),
            (-.365,1.556,.36),(-.388,1.464,.392)], [.047,.031,.026,.025,.026,.031], REEF, n=36, sides=12)
    f.lathe([(0,0),(.095,0),(.096,.012),(.064,.045),(.032,.062),(0,.064)],
            (-.388,1.436,.392), color=DEEP, coat='satin')
    f.bone('Beacon', (-.416,1.245,.399), 'Bulb')
    f.clay(egg((-.388,1.361,.392),(.123,.119,.123)), fade((1.24,'ffdf66'),(1.351,GOLD),(1.455,HONEY)),
           (.2,.02,.23), tag='lamp', tris=1360)
    f.bead((-.422,1.406,.487),.023,'fff6b3','glow',axis=(-.3,.4,.85),rise=.34)


def helper(f):
    f.bone('Hull', (0,.435,0))
    # One cast bell with a rolled lip, a visible clapper and a swinging loop.
    profile = [(0,.207),(.255,.207),(.332,.18),(.393,.18),(.414,.195),(.416,.222),
               (.402,.244),(.36,.27),(.323,.328),(.302,.416),(.286,.535),(.262,.603),
               (.219,.667),(.161,.716),(.086,.746),(0,.752)]
    f.lathe(profile,(0,0,0),color=[INK]*3+[HONEY]*2+[GOLD]*2+[HONEY]+[GOLD]*7,coat='satin',seg=48)
    f.clay(egg((0,.185,0),.096),HONEY,'satin',tris=450,tag='clapper')
    f.bone('Crest',(0,.717,0))
    f.clay(hoop((0,.816,0),.099,.036,(0,0,1)),REEF,'satin',tag='loop',tris=1020)
    f.use('Hull')
    # Surface proxy follows the taper of the bell for the facial features.
    radii, heights = np.array(profile[6:]).T
    front = Field(lambda p: np.hypot(p[:,0],p[:,2]) - np.interp(p[:,1],heights,radii),
                  (-.42,.24,-.42),(.42,.76,.42))
    f.eyes(on=front, at=(.115,.474), size=.063, wide=.83, iris=INK)
    f.mouth('o',on=front,at=(0,.408),size=.092,color=INK)
    for k in f.sides('Foot',(.176,.217,0)):
        f.clay(join(.024,egg((k*.185,.083,.036),(.102,.084,.129)),
                    limb([(k*.176,.22,0),(k*.185,.115,.018)],[.058,.062])).above(.002,.014),
               DEEP, 'satin', tag='shoe',tris=600)
    for k in f.sides('Paw',(.264,.433,0)):
        wing = join(.018, *[egg((k*x,y,-.015),(a,b,.048),rot(z=k*t))
                           for x,y,a,b,t in ((.425,.538,.205,.073,44),(.422,.462,.164,.067,19),(.392,.398,.114,.055,-3))])
        f.clay(wing, MILK, 'satin', tag='wing',tris=1250)
