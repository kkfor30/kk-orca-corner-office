"""Set BUDDY to a short name, then run figure.mjs build scripts/buddies/sculpt.py --part lead --pack buddies."""
import json
import os
from pathlib import Path
from figurekit import *

key = os.environ['BUDDY']
pack = json.loads((Path(__file__).resolve().parents[2] / 'casts/buddies/cast.json').read_text(encoding='utf8'))
CAST = next(row for row in pack['figures'] if row['lead']['id'] == 'buddy-' + key)
DETAIL = .77


def coral(f):
    shell, red, cream = 'f57b47', 'd94c28', 'ffda98'
    # Soft bevels on the stair steps keep this silhouette crisp even at 34px.
    body = join(.009, block((0, .64, 0), (.398, .354, .308), .034),
                block((0, .65, 0), (.474, .264, .251), .029),
                block((0, .67, 0), (.324, .39, .24), .026))
    f.blob(fade((.25, 'e45b2e'), (.94, 'ff8c51')), shape=body, pivot=(0, .55, 0), coat='clay')
    bib = [(-.219, -.11), (.219, -.11), (.219, .048), (.15, .048), (.15, .123),
           (-.15, .123), (-.15, .048), (-.219, .048)]
    f.clay(plate(bib, (0, .41, .31), .038, .011), cream, 'clay', tris=680)
    f.eyes(at=(.201, .773), size=.078, wide=.86, iris='412021')
    f.mouth('smile', at=(0, .694), size=.076, thick=.014)
    for k in [-1, 1]:
        f.pad(body, (k*.282, .663, 0), .057, .031, 'ffaf87')
    for k in f.sides('Foot', (.292, .344, 0)):
        for x, z, lift in [(.447, .242, 0), (.548, 0, .012), (.473, -.224, .019)]:
            f.use('Hull' if z else ('FootL' if k == 1 else 'FootR'))
            f.clay(limb([(k*.291, .345, z*.7), (k*x, .227, z), (k*(x+.046), .059+lift, z)],
                        [.074, .065, .059], n=5).above(0), red, 'clay', tris=364)
            f.clay(block((k*x, .216, z), (.074, .073, .078), .026, rot(z=k*21)), shell, 'clay', tris=190)
    claw = [(-.135,-.13), (.075,-.13), (.075,-.078), (.14,-.078), (.14,.132),
            (.09,.132), (.09,.201), (-.006,.201), (-.006,.117), (.027,.117),
            (.027,.021), (-.045,.021), (-.045,.082), (-.132,.082)]
    for k in f.sides('Paw', (.387, .58, 0)):
        f.clay(limb([(k*.38,.58,0), (k*.51,.64,0), (k*.547,.902,.012)],
                    [.072,.069,.071]), red, 'clay', tris=520)
        f.clay(block((k*.53,.761,.01), (.069,.068,.078), .025, rot(z=-k*27)), shell, 'clay', tris=254)
        f.clay(plate([(k*x,y) for x,y in claw], (k*.569,1.02,.023), .163, .019, up=(-k*.1,1,0)),
               fade((.865,'e75a2b'),(1.22,'ff945b')), 'clay', tris=1480)


def screen(f, y, z, color, blink=False):
    # Raised pixel strips, readable on the screen even at a distance.
    for k in (-1, 1):
        if blink:
            pixels = [(-3,-3),(0,-3),(0,-2),(2,-2),(2,-1),(3,-1),(3,1),
                      (2,1),(2,2),(0,2),(0,3),(-3,3),(-3,2),(-2,2),(-2,1),
                      (0,1),(0,-1),(-2,-1),(-2,-2),(-3,-2)]
            eye = plate([(-k*x*.020,y0*.021) for x,y0 in pixels], (k*.174,y,z), .022,.003)
        else:
            eye = block((k*.15,y,z), (.037,.061,.012), .011)
        f.clay(eye, color, 'glow', tris=580 if blink else 184)
    smile = [(-4,1),(-2,1),(-2,0),(2,0),(2,1),(4,1),(4,-1),(2,-1),(2,-2),(-2,-2),(-2,-1),(-4,-1)]
    f.clay(plate([(x*.019,t*.019) for x,t in smile], (0,y-.085,z), .023,.004),color,'glow',tris=410)


def capsule(f):
    blue, white, navy, steel = '2272ec', 'ecf4ff', '182f61', 'b7c8df'
    f.body(white, coat='satin', shape=egg((0,.387,0),(.314,.296,.247)),
           zones=[(block((0,.492,.23),(.16,.197,.13),.069),blue)])
    f.clay(block((0,.439,.248),(.094,.056,.021),.021),navy,'rubber')
    f.clay(block((0,.44,.264),(.081,.041,.014),.013),'45ecff','glow')
    f.legs(white,foot=blue,at=(.163,.23,0),size=1.07,coat='satin')
    for k in f.sides('Paw',(.247,.49,0)):
        f.clay(limb([(k*.228,.495,.0),(k*.397,.427,.04),(k*.49,.502,.104)], [.095,.08,.066]),white,'satin',
               [(block((k*.287,.48,0),(.023,.134,.125),.008),navy)])
        f.clay(join(.025,egg((k*.499,.526,.122),(.088,.093,.08)),
                    egg((k*.449,.573,.173),(.045,.057,.044))),blue,'satin')
    f.head(white,shape=block((0,.944,0),(.457,.387,.35),.252),neck=.604,coat='satin',
           zones=[(block((0,1.281,0),(.178,.14,.351),.056),blue)])
    f.clay(block((0,.937,.245),(.399,.293,.141),.138),navy,'rubber',tris=2300)
    f.clay(block((0,.941,.301),(.379,.269,.098),.095),fade((.67,'1a3553'),(1.22,'09142e')),'glass',tris=1920)
    screen(f,.976,.4,'47f6ff',True)
    for k in [-1,1]:
        f.lathe([(0,0),(.124,.007),(.148,.046),(.148,.08),(.13,.104),(.098,.111),(.086,.127),(0,.127)],
                (k*.403,.927,0),(k,0,0),[navy,navy,steel,steel,white,blue,blue],'satin')
        f.clay(block((k*.467,1.106,-.036),(.021,.151,.023),.02),steel,'metal',tris=256)


def azure(f):
    blue = fade((.05,'195ac9'),(.79,'2786ff'),(1.04,'5aadff'))
    belly = 'd6edff'
    # The white chin follows the smile line and wraps continuously underneath.
    body = egg((0,.495,.015),(.501,.489,.512)).above(.006)
    chin = Field(lambda p: p[:,1] - .355 - .32*p[:,0]**2 + .31*(.524-p[:,2]),
                 (-.61,-.1,-.55),(.59,.52,.55))
    f.blob(blue,shape=body,coat='satin',zones=[(chin,belly,'clay')],pivot=(0,.479,0))
    for k in (-1,1):
        f.pad(body,(k*.332,.436,0),.052,.025,'e891a4',side=(k*.55,0,1))
    f.eyes(at=(.229,.536),size=.083,wide=.9,iris='0a2558',spark=1.15)
    f.mouth('smile',at=(0,.393),size=.159,color='0c2962',thick=.015)
    for x in [-.205,-.105,0,.105,.205]:
        f.line(body,[(x,.321,0),(x*.92,.226,0),(x*.8,.134,0),(x*.55,.056,0)],
               [.002,.004,.005,.002],'98c2eb',side=(0,-.2,1),lift=.001)
    for k in f.sides('Paw',(.321,.348,.054)):
        f.clay(limb([(k*.302,.346,.126),(k*.449,.213,.116),(k*.544,.131,.073)],
                    [.123,.098,.044],[.085,.069,.032],(0,1,0)),blue,'satin',tris=980)
    f.bone('Tail',(.187,.378,-.186))
    stem = limb([(.159,.391,-.158),(.381,.348,-.36),(.529,.421,-.416),(.597,.603,-.444)],
                [.231,.175,.113,.066],n=28)
    flukes = [limb([(.586,.581,-.442),(.598+k*.106,.69,-.453),(.612+k*.177,.782+.027*k,-.456)],
                   [.056,.089,.019],[.046,.052,.015],(0,0,1)) for k in [-1,1]]
    f.clay(join(.035,stem,*flukes),blue,'satin',tris=2810)
    f.bone('Crest',(0,.943,.018))
    jet = [limb([(0,.943,0),(0,1.086,0),(-.117,1.198,-.019),(-.171,1.202,-.023)],
                [.032,.034,.046,.033])]
    for k in (-1,1):
        jet.append(limb([(0,1.04,0),(k*.083,1.117,.019),(k*.159,1.123,.027),
                         (k*.187,1.081,.023)],[.026,.034,.044,.036]))
    ice = fade((.989,'3cc5f8'),(1.15,'9deaff'),(1.22,'45baf6'))
    f.clay(join(.026,*jet),ice,'glass',tris=1890)
    f.clay(egg((.074,1.231,.011),(.029,.05,.03),rot(z=-38)),'7bdeff','glass',tris=241)
    for k in [-1,1]:
        f.bead((-.005+k*.158,1.145,.062),.012,'ffffff','glow',seg=9)


def crescent(f, at, r, side=1):
    x,y,z = at
    disk = egg(at,(r,r,.017))
    cut = egg((x+side*r*.42,y+r*.29,z),(.85*r,.85*r,.06))
    f.clay(disk.cut(cut,.003),'ffbd39','satin',tris=390,h=.0035)


def kimi(f):
    white, navy, gold = 'f5f5ff', '1e345c', 'edb54b'
    suit = f.body(white, wide=1.11, deep=1.04, coat='clay')
    f.clay(block((0,.417,-.22),(.226,.21,.106),.073),navy,'satin',tris=620)
    f.clay(block((0,.436,-.291),(.192,.18,.057),.052),white,'satin',tris=460)
    f.clay(block((0,.404,.244),(.107,.09,.034),.031),navy,'satin',tris=430)
    crescent(f,(0,.402,.28),.064)
    f.line(suit,[(-.235,.293,0),(-.13,.264,0),(0,.248,0),(.13,.264,0),(.235,.293,0)],.016,navy)
    for k in [-1,1]:
        f.bead((k*.144,.322,.219),.035,gold,'metal')
        f.bead((k*.144,.322,.24),.023,navy,'satin')
    f.lathe([(0,0),(.281,0),(.319,.024),(.319,.051),(.287,.079),(0,.079)],(0,.531,0),color=navy,coat='satin')
    f.legs(white,foot=navy,size=1.05,at=(.145,.199,0),coat='satin')
    f.arms(white,navy,at=(.244,.48,0),reach=(.109,-.162,.088),thick=.079,coat='clay',
           zones=[(block((0,.437,0),(.47,.019,.29),.01),navy)])
    f.bone('Face',(0,.57,0))
    f.clay(egg((0,.906,-.046),(.474,.406,.395)),white,'satin',tris=3170)
    f.clay(egg((0,.887,.194),(.435,.354,.223)),navy,'rubber',tris=1690)
    face=egg((0,.891,.243),(.379,.309,.233))
    f.shape['head']=f.clay(face,'ffe7d3','clay',tris=2440)
    f.eyes(at=(.155,.897),size=.068,iris='392438')
    for k in (-1,1):
        f.pad(face,(k*.227,.82,.242),.047,.028,'ffaba4')
    f.mouth('cat',at=(0,.816),size=.055,thick=.009)
    f.nose('ed8387',at=(0,.866),size=.029,kind='triangle')
    f.lathe([(.412,.269),(.431,.301),(.427,.326),(.409,.347),(.385,.344),(.372,.313),(.387,.273)],
            (0,.894,0),(0,0,1),[navy,'415880',navy,'92b8de',navy,navy],'satin',seg=56,squash=(1,.815))
    # A clear curved lens spans the retaining ring, with two catches of light.
    profile=[(.394*np.cos(t),.33+.22*np.sin(t)) for t in np.linspace(0,pi/2,13)]
    f.lathe(profile,(0,.894,0),(0,0,1),'cfecff','visor',seg=40,squash=(1,.815),shade=False)
    f.wire([(-.273,1.045,.459),(-.228,1.097,.454),(-.156,1.135,.45)],
           [.005,.016,.006],'f6fbff','glow',n=12,shade=False)
    f.bead((-.288,1.009,.461),.013,'e7f8ff','glow',shade=False)
    for k in (-1,1):
        f.lathe([(0,0),(.111,.015),(.124,.047),(.117,.084),(.084,.087),(.078,.101),(0,.101)],
                (k*.421,.88,.023),(k,0,0),[navy,navy,'435985',navy,gold,gold],'satin',seg=24)
        turn=rot(z=-k*17)
        f.clay(egg((k*.24,1.381,-.018),(.129,.265,.093),turn),'fff2e4','clay',tris=1050)
        f.clay(egg((k*.243,1.407,.042),(.075,.18,.049),turn),'394873','clay',tris=586)
        crescent(f,(k*.217,1.36,.094),.084,k)


def grok(f):
    rust, ember, cream, soot = 'b33818','e75a20','ffe6c8','392124'
    f.body(ember,wide=1.13,belly='53312a',coat='clay')
    f.legs(soot,at=(.147,.224,0),size=1.04,coat='clay')
    f.arms(soot,at=(.237,.523,0),reach=(.097,-.215,.078),thick=.077,coat='clay')
    f.bone('Tail',(.116,.21,-.15))
    tail=limb([(.088,.186,-.145),(.302,.184,-.296),(.484,.254,-.302),(.624,.382,-.264)],
              [.072,.124,.158,.107],n=24)
    bands=[(block((x,y,-.25),(width,.244,.31),.02,rot(z=angle)), '6b281e')
           for x,y,width,angle in [(.304,.174,.044,8),(.456,.251,.042,24),(.696,.42,.139,42)]]
    f.clay(tail,'ce461c','clay',bands,tris=2060)
    f.use('Hull')
    for y,z,tilt,color in [(.542,.018,-7,'181d30'),(.59,0,7,'303448')]:
        f.clay(hoop((0,y,z),.245,.069,(tilt/70,1,.11),squash=(1,.95)),color,'cloth',tris=930)
    f.clay(limb([(.164,.562,-.092),(.38,.507,-.132),(.553,.588,-.103)],
                [.045,.081,.013],[.036,.029,.012],(0,0,1)),'20253a','cloth',tris=655)
    head=join(.066,egg((0,.936,0),(.478,.386,.375)),egg((0,.819,.023),(.537,.245,.346)))
    patches=[]
    for k in [-1,1]:
        patches.extend([(egg((k*.243,.807,.286),(.144,.165,.123),rot(z=k*26)),rust),
                        (egg((k*.405,.781,.258),(.099,.167,.182),rot(z=k*29)).cut(
                            egg((k*.279,.744,.321),(.092,.136,.16)),.006),cream)])
    f.head(fade((.618,'b23817'),(1.26,'f46b22')),shape=head,neck=.619,coat='clay',zones=patches)
    for k in (-1,1):
        ear=limb([(k*.281,1.098,-.033),(k*.347,1.22,-.034),(k*.416,1.338,-.042)],
                 [.157,.123,.042],[.084,.071,.042],(0,0,1))
        inside=limb([(k*.298,1.141,.02),(k*.35,1.224,.024),(k*.407,1.309,.017)],
                    [.095,.07,.016],[.038,.037,.014],(0,0,1))
        f.clay(ear.cut(inside,.016),cream,'clay',[(inside.move(z=-.016),'683829')],tris=1230)
    f.eyes(at=(.189,.895),size=.078,wide=.93,iris='46241f')
    for k in [-1,1]:
        f.pad(head,(k*.162,1.03,.03),.061,.031,cream,tilt=k*28,dome=.01)
    snout=f.clay(egg((0,.789,.339),(.171,.139,.089)),cream,'clay',tris=1100)
    f.mouth('cat',on=snout,at=(0,.762),size=.077,thick=.011)
    f.nose('28191a',on=snout,at=(0,.829),size=.047,kind='triangle')
    # A tilted satin titanium annulus clearing the outer corners of the ears.
    f.lathe([(.601,-.013),(.647,-.013),(.661,-.008),(.661,.008),(.647,.013),(.601,.013),(.595,0),(.601,-.013)],
            (0,1.158,0),(-.204,1,-.086),'d4d8e8',(.29,.48,.025),seg=64)


def open(f):
    ivory, dark, graphite = 'f3e6cd','232632','3d414c'
    body=block((0,.685,0),(.423,.471,.293),.055)
    f.blob(ivory,shape=body,pivot=(0,.555,0))
    for k in f.sides('Foot',(.216,.238,0)):
        f.clay(block((k*.211,.167,0),(.089,.132,.105),.023),graphite,'rubber',tris=350)
        f.clay(block((k*.211,.058,.036),(.115,.058,.152),.031),dark,'rubber',tris=430)
    f.use('Hull')
    for x in [-.262,0,.262]:
        for z in [-.142,.142]:
            f.lathe([(0,0),(.091,0),(.091,.056),(.083,.067),(0,.067)],(x,1.148,z),color=ivory,coat='clay',seg=18)
    for k in [-1,1]:
        f.lathe([(0,0),(.112,.012),(.112,.071),(.093,.081),(0,.081)],(k*.408,.81,0),(k,0,0),
                [dark,dark,graphite,graphite],'rubber',seg=24)
        for i in [-1,0,1]:
            f.clay(block((k*.419,1.022,i*.072),(.011,.05,.014),.009),'a69c8d','clay',tris=84)
    f.clay(block((0,.824,.302),(.371,.275,.046),.044),graphite,'rubber',tris=1520)
    f.clay(block((0,.824,.343),(.329,.232,.038),.038),'101922','glass',tris=1270)
    f.clay(block((0,.824,.356),(.307,.21,.039),.039),fade((.614,'173b36'),(1.04,'102827')),'glass',tris=1340)
    screen(f,.852,.397,'28f5ac')
    for x,w in [(-.256,.053),(-.108,.052),(.211,.112)]:
        f.clay(block((x,.396,.305),(w,w*.42+.026,.033),.017),graphite,'rubber',tris=361)
    for k in f.sides('Paw',(.391,.569,.033)):
        f.clay(limb([(k*.393,.567,.032),(k*.476,.459,.024),(k*.501,.358,.103)],
                    [.056,.073,.069]),graphite,'rubber',tris=816)
        if k==1:
            tool=[(-.023,-.201),(.023,-.201),(.023,.086),(.084,.135),(.084,.215),
                  (.044,.244),(.044,.164),(0,.14),(-.044,.164),(-.044,.244),(-.084,.215),(-.084,.135),(-.023,.086)]
            f.clay(plate(tool,(.506,.36,.112),.044,.009,up=(.52,1,-.25)),
                   'c2ced6',(.28,.54,0),tris=1230)
            f.clay(hoop((.417,.185,.158),.037,.014,(0,0,1)),'bccad5','metal',tris=332)


def magnetic(f, radius, thick):
    spectrum = fade((-radius,'27c7ed'),(-.07,'68faff'),(.19,'6970ff'),(radius,'d654ff'),axis=0)
    section = [(radius+thick*np.cos(t), thick*np.sin(t)) for t in np.linspace(0,2*pi,13)]
    f.lathe(section,(0,.121,0),(-.208,1,.085),spectrum,
            ['satin','glow','metal','metal','glow','satin']*2,seg=64)


def anti(f):
    # A single fourfold field. Smooth the angular modulation near the poles
    # to get one convex belly, with the four tips in the equatorial plane.
    def star(p):
        x,y,z=p.T
        y=(y-.884)*1.045
        r=x*x+y*y
        four=(x**4-6*x*x*y*y+y**4)/(r+.007)**2
        radius=.487+.228*((1+four)/2)**1.7
        return .36*(np.sqrt(r/radius**2+(z/.351)**2)-1)
    body=Field(star,(-.74,.16,-.38),(.74,1.61,.38))
    palette=fade((-.56,'24d4ff'),(-.22,'4799ff'),(.08,'956eff'),(.38,'dc83fc'),(.67,'ffabce'),axis=0)
    f.blob(lambda p,n: palette(np.column_stack((p[:,0]-.77*(p[:,1]-.87),p[:,1:])),n),
           shape=body,pivot=(0,.827,0),coat='satin')
    magnetic(f,.431,.032)
    f.eyes(at=(.183,.997),size=.077,wide=.86,iris='332047',spark=1.15)
    for k in (-1,1):
        f.pad(body,(k*.277,.894,0),.06,.04,'ff85ac')
    f.mouth('smile',at=(0,.917),size=.081,thick=.016,color='261736')
    for k in f.sides('Paw',(.276,.789,.223)):
        f.clay(limb([(k*.282,.78,.221),(k*.232,.725,.292),(k*.187,.694,.315)],
                    [.063,.079,.057]),'bb7df8' if k==1 else '838bff','satin',tris=880)


def spectra(f):
    gold = fade((.21,'f69b15'),(.52,'ffdb36'),(.81,'fff392'))
    pink = fade((.54,'a44bda'),(.85,'d471ed'),(1.29,'ffa1ef'),(1.43,'d8bb4f'))
    fruit=limb([(-.296,.322,.236),(-.123,.379,.13),(.06,.584,.025),(.108,.852,-.015)],
               [.088,.177,.243,.251],n=22)
    f.blob(gold,shape=fruit,pivot=(0,.72,0))
    f.clay(egg((-.341,.302,.275),(.043,.072,.074),rot(y=32,z=26)),'914422','clay',tris=370)
    magnetic(f,.437,.026)
    hood=join(.062,egg((.042,.979,0),(.393,.401,.351)),
              limb([(.047,1.236,0),(.128,1.353,-.008),(.211,1.51,-.03)],[.182,.106,.075]))
    f.clay(hood,pink,'satin',tris=3590)
    f.clay(egg((.228,1.542,-.03),(.078,.044,.078),rot(z=-28)),'87512b','clay',tris=350)
    face=f.clay(egg((0,1.004,.242),(.307,.284,.191)),
                fade((.74,'ffa425'),(1.269,'ffe953')),'clay',tris=2380)
    f.eyes(on=face,at=(.146,1.035),size=.061,wide=.89,iris='633122')
    for k in (-1,1):
        f.pad(face,(k*.204,.954,.242),.044,.026,'ff8875',side=(k*.39,0,1))
    f.mouth('open',on=face,at=(0,.976),size=.085,color='6c2025')
    for k in f.sides('Paw',(.145,.739,.237)):
        flap=limb([(k*.076,.704,.268),(k*.26,.79,.259),(k*.416,.735,.226),(k*.551,.579,.16)],
                  [.086,.174,.151,.036],[.053,.067,.059,.034],(0,1,0),n=22)
        f.clay(flap,'e980e6','clay',tris=1920)
        f.clay(flap.move(y=-.036),'ffcd3d','clay',tris=1660)
    for k in f.sides('Wing',(.214,.829,-.124)):
        # Separate overlapping feathers curl away from the shoulder.
        for i in range(3):
            feather=limb([(k*.225,.82,-.113),(k*(.45+.032*i),.734+.076*i,-.125-.03*i),
                          (k*(.533+.06*i),.68+.183*i,-.103-.03*i)],
                         [.076,.091,.048],[.052,.071,.047],(0,0,1))
            f.clay(feather,'fff6fb','clay',tris=695)
        f.clay(egg((k*.38,.797,-.08),(.118,.102,.07)),'fcecff','clay',tris=520)



def glm(f):
    white, coal, blue, ice='eef2ff','252a3d','3859ff','56ecff'
    f.body(white,shape=egg((0,.379,-.094),(.369,.297,.433)),coat='satin')
    f.clay(egg((0,.401,.172),(.247,.177,.093)),coal,'rubber',tris=620)
    f.clay(block((0,.353,.255),(.099,.04,.021),.019),blue,'glow',tris=260)
    f.clay(block((0,.357,.276),(.066,.013,.007),.006),ice,'glow',tris=100)
    for bone,z,x in [('Paw',.173,.248),('Foot',-.298,.266)]:
        for k in f.sides(bone,(x,.323,z)):
            a=(k*x,.249,z)
            f.clay(egg(a,(.148,.152,.157)),white,'satin',tris=650)
            f.lathe([(0,0),(.09,0),(.108,.015),(.11,.053),(.084,.132),(.108,.153),(.108,.18),(0,.18)],
                    (k*(x+.034),0,z+.026),color=[coal]*5+['3d4863',coal],coat='rubber',seg=16)
            f.lathe([(0,0),(.09,0),(.088,.027),(.055,.032),(.048,.037),(.036,.04),(0,.04)],
                    (k*(x+.126),.271,z),(k,0,0),[coal,coal,coal,blue,ice,blue],'satin',seg=16)
    f.bone('Tail',(.122,.323,-.33))
    f.wire([(.119,.332,-.304),(.398,.342,-.483),(.557,.353,-.447),(.628,.476,-.402)],.036,coal,n=21)
    flame=join(.013,limb([(.628,.459,-.398),(.65,.52,-.398),(.61,.666,-.398)],[.042,.081,.008]),
               limb([(.642,.494,-.4),(.707,.571,-.4)],[.047,.011]))
    f.clay(flame,fade((.459,blue),(.573,ice),(.668,'acffff')),'glow',tris=688)
    f.head(white,shape=block((0,.788,.089),(.465,.365,.375),.285),neck=.511,coat='satin')
    f.clay(block((0,.82,.367),(.393,.248,.121),.119),coal,'rubber',tris=1600)
    f.clay(block((0,.826,.404),(.37,.225,.099),.098),fade((.63,'101533'),(1.05,'1a2759')),'glass',tris=1820)
    for pts in [[(-.196,.935),(-.079,.858),(-.196,.782)],[(.061,.8),(.209,.8)]]:
        line=[(x,y,.505) for x,y in pts]
        f.wire(line,.022,ice,'glow',raw=True,sides=10)
        for p in line: f.bead(p,.022,ice,'glow',rise=.93,seg=10)
    nose=f.clay(block((0,.627,.437),(.235,.125,.104),.102),white,'satin',tris=1420)
    for k in (-1,1):
        f.pad(nose,(k*.099,.643,.4),.029,.043,coal,'rubber')
        f.line(nose,[(k*.03,.565,0),(k*.066,.572,0),(k*.085,.589,0)],.005,'808aa6',n=8)
        f.lathe([(0,0),(.119,.004),(.128,.021),(.112,.044),(.089,.047),(.073,.048),(.066,.051),(0,.051)],
                (k*.425,.715,.193),(k,0,.31),[coal,coal,coal,blue,ice,blue,coal],'satin',seg=24)
        ear=egg((k*.491,.874,.003),(.188,.114,.093),rot(z=-k*18))
        cup=egg((k*.521,.858,.075),(.141,.075,.052),rot(z=-k*18))
        f.clay(ear.cut(cup,.01),coal,'rubber',[(plane((0,.913,0),(0,-1,0)),white)],tris=940)
        horn=limb([(k*.317,1.003,.116),(k*.459,1.095,.105),(k*.467,1.209,.097),(k*.361,1.343,.082)],
                  [.119,.105,.075,.013],n=23)
        f.clay(horn,blue,(.24,.12,.27),tris=1550)
        f.line(horn,[(k*.347,1.057,0),(k*.45,1.122,0),(k*.457,1.211,0),(k*.389,1.313,0)],
               [.023,.018,.012,.004],ice,'glow',lift=.003)



def qwen(f):
    pearl,lavender,blue='fff5fb','a58bff','7366ec'
    cloud=fade((.534,'dadfff'),(.635,'fcffff'))
    f.body(pearl,shape=egg((0,.363,-.062),(.359,.323,.341)),coat='clay')
    for name,x,z in [('Paw',.159,.176),('Foot',.288,-.115)]:
        for k in f.sides(name,(x,.347,z)):
            leg=join(.042,egg((x*k,.216,z),(.135,.197,.126)),
                     egg((x*k,.084,z+.046),(.131,.089,.139))).above(.002)
            f.clay(leg,pearl,'clay',[(egg((k*x,.284,z+.119),(.09,.056,.06)),lavender)],tris=748)
            if name=='Paw':
                for j in (-1,0,1):
                    f.clay(egg((k*x+.064*j,.073,.33-.015*abs(j)),(.048,.059,.05)),'ffebf2','clay',tris=196)
    f.bone('Tail',(.115,.231,-.208))
    f.clay(limb([(.117,.247,-.201),(.364,.181,-.316),(.553,.248,-.33),(.62,.416,-.281)],
                [.125,.096,.066,.051]),pearl,'clay',tris=1050)
    vapor=join(.024,egg((.627,.464,-.27),.103),egg((.719,.468,-.266),.074),
               limb([(.611,.5,-.265),(.651,.581,-.257),(.757,.606,-.251)],[.081,.066,.014]))
    f.clay(vapor,lavender,'satin',tris=866)
    f.use('Hull')
    collar=[egg((.345*math.cos(t),.533+.021*math.cos(t*3),.29*math.sin(t)),
                (.14,.108,.13)) for t in np.linspace(0,2*pi,11)[:-1]]
    f.clay(join(.048,*collar),cloud,'clay',tris=2060)
    for k in (-1,1):
        spiral=[(k*(.18+.013*t*math.cos(t)),.544+.013*t*math.sin(t),.389-.003*t) for t in np.linspace(0,5.81,35)]
        f.wire(spiral,[.019,.037,.048],'f6fbff','clay',raw=True,sides=9)
    f.head(pearl,wide=1.19,tall=1.12,deep=1.14,jowl=1,y=.903,neck=.59,coat='satin')
    for k in (-1,1):
        ear=egg((k*.441,1.038,-.014),(.158,.107,.089),rot(z=k*19))
        cup=egg((k*.46,1.038,.049),(.125,.067,.052),rot(z=k*19))
        f.clay(ear.cut(cup,.014),'928eff','clay',[(cup.move(z=-.024),'efc7ec')],tris=804)
        horn=join(.021,limb([(k*.232,1.118,.011),(k*.351,1.247,.004),(k*.352,1.362,-.011)],
                            [.089,.077,.032]),limb([(k*.304,1.192,.018),(k*.248,1.284,.022)],[.057,.03]))
        f.clay(horn,'ffbe5b',(.37,.31,.04),tris=902)
        f.clay(limb([(k*.145,1.066,.305),(k*.203,1.078,.28),(k*.265,1.048,.255)],
                    [.025,.039,.024]),lavender,'satin',tris=388)
        f.wire([(k*.314,.824,.29),(k*.433,.824,.314),(k*.574,.793,.279),
                (k*.626,.859,.25),(k*.578,.897,.257)],[.014,.024,.019,.016,.009],lavender,'satin',n=26)
        for i in range(2):
            f.clay(egg((k*(.427-.019*i),.888-i*.108,-.103),(.117,.086,.133),rot(z=k*24)),
                   lavender if i else blue,'clay',tris=418)
    f.eyes(at=(.187,.913),size=.071,iris='512643')
    f.mouth('open',at=(0,.806),size=.096,color='76203b')
    for k in (-1,1):
        f.pad(f.shape['head'],(k*.268,.832,0),.057,.032,'ffa0b8')
    snout=f.clay(egg((0,.866,.375),(.119,.062,.067)),'ffe7f0','satin',tris=638)
    for k in (-1,1): f.pad(snout,(k*.055,.875,.39),.012,.014,'ab638e',seg=14)
    f.clay(limb([(.144,1.204,.119),(.018,1.237,.2),(-.072,1.151,.289)],
                [.041,.084,.029]),lavender,'satin',tris=710)
    for i in range(4):
        t=.21+i*.38
        f.clay(egg((0,.901+.319*math.cos(t),-.327*math.sin(t)),(.105,.113,.098)),
               lavender,'satin',tris=264)
    f.bone('Prop',(0,1.523,0),'Face')
    for theta in range(0,360,60):
        blade=[rot(z=theta)@np.array(v)+(0,1.523,0) for v in [(0,0,0),(.061,.094,.012),(.023,.178,.003)]]
        f.clay(limb(blade,[.022,.052,.012],[.015,.027,.01],(0,0,1)),
               fade((-.17,blue),(.176,'46d4ff'),axis=0),'satin',tris=312)
    f.bead((0,1.523,.035),.035,'8efaff','glow')
    f.lathe([(.231,-.004),(.237,0),(.231,.005),(.226,0),(.231,-.004)],
            (0,1.523,0),(.13,1,0),'aca8ff','glow',seg=40,bone='Face')



lead = globals()[key]
