"""Set ROLE to a registered outfit ID. Build with figure.mjs --pack roles --part lead."""
import json
import os
from pathlib import Path
from figurekit import *

roles = json.loads((Path(__file__).resolve().parents[2] / 'casts/roles/cast.json').read_text(encoding='utf8'))
key = os.environ['ROLE'].replace('-', '_')
CAST = {'lead': next(b for b in roles['extras'] if b['id'] == os.environ['ROLE'])}
DETAIL = .65
navy, ink, milk, white = '1d3057', '2b2029', 'fff1d5', 'f5f9ff'
brass, blue, cyan, red = 'ecad42', '387aca', '48eeff', 'e83c36'
both = (-1, 1)


def oval(f, p, r, c, coat='clay', t=530, **turn):
    return f.clay(egg(p,r,rot(**turn)),c,coat,tris=t)


def tile(f, p, r, c, edge=.012, coat='satin', t=240, **turn):
    return f.clay(block(p,r,edge,rot(**turn)),c,coat,tris=t)


def stroke(f, points, w, c, coat='satin', n=10):
    f.wire(points,w,c,coat,n=n,sides=7)


def arm(f, k, path, sleeve, paw=None, width=.087, hand=.098, parent='Hull'):
    f.bone('PawL' if k==1 else 'PawR',path[0],parent)
    f.clay(limb(path,[width,width*.96,width*.82]),sleeve,'cloth',tris=910)
    return oval(f,path[-1],hand,paw or sleeve,t=624)


def blush(f, x, y, w=.047):
    for k in both:
        f.pad(f.shape['head'],(k*x,y,0),w,w*.53,'ff9c91',seg=22)


def muzzle(f, y, color=milk, depth=.332, scale=1, smile='cat'):
    snout=oval(f,(0,y,depth),(.18*scale,.119*scale,.087),color,t=1090)
    f.nose(ink,on=snout,at=(0,y+.039),size=.052*scale,kind='triangle')
    f.mouth(smile,on=snout,at=(0,y-.023),size=.07*scale,thick=.01)


def cap(f, color, back=False):
    k=-1 if back else 1
    crown=egg((0,1.205,0),(.391,.236,.338)).above(1.21,.026)
    f.clay(crown,color,'cloth',tris=1692)
    oval(f,(0,1.218,k*.284),(.353,.037,.217),color,'rubber',t=794,x=6*k)
    oval(f,(0,1.442,0),(.048,.018,.048),color,'cloth',t=196)
    if back:
        tile(f,(0,1.263,.323),(.114,.04,.022),'972b2a',.019)
        for j in range(-2,3): f.bead((.04*j,1.263,.346),.009,milk,seg=8)


def studio(f):
    cream, toffee, steel = 'f9d69e','b87542','92a7c7'
    f.body(cream,tall=1.08,wide=1.05,belly=milk)
    f.legs(cream,at=(.158,.214,0),size=1.08)
    f.bone('Tail',(-.118,.23,-.123))
    f.clay(limb([(-.118,.23,-.123),(-.336,.221,-.17),(-.479,.337,-.174)],
                [.072,.083,.021]),cream,'clay',[(plane((-.385,.259,0),(.7,-1,0)),milk)],tris=876)
    f.head(cream,wide=1.17,tall=1.09,deep=1.05,y=.96,neck=.674)
    f.ears('droop',toffee,at=(.327,1.076,-.009),size=1.29)
    f.eyes(at=(.167,.973),size=.071,iris='552518')
    blush(f,.256,.881)
    muzzle(f,.869,milk,.34,1.02,'open')
    f.brows('8c542e',at=(.178,1.102),tilt=13)
    cap(f,navy)
    stroke(f,[(-.464,1.012,0),(-.41,1.272,0),(-.218,1.438,0),(0,1.478,0),
              (.218,1.438,0),(.41,1.272,0),(.464,1.012,0)],.042,'132340','rubber',32)
    for k in both:
        f.lathe([(0,0),(.152,.012),(.182,.062),(.175,.118),(.147,.136),(.146,.16),(.122,.186),(.09,.193),(0,.193)],
                (k*.367,.98,.041),(k,0,.23),['111b30','111b30',navy,steel,navy,navy,'425786',navy],'satin',seg=26)
    tile(f,(0,1.324,.299),(.167,.058,.024),red,.023)
    f.bead((-.112,1.324,.324),.024,white,'glow')
    glyphs=[[(0,0),(0,6),(3,6),(3,3),(0,3),(3,0)],[(3,6),(0,6),(0,0),(3,0)],[(3,6),(0,6),(0,0),(3,0)]]
    for i,glyph in enumerate(glyphs):
        x=-.052+i*.067
        f.wire([(x+.012*u,1.29+.011*v,.325) for u,v in glyph],.006,white,raw=True)
        if i==1: stroke(f,[(x,1.323,.325),(x+.031,1.323,.325)],.006,white,n=3)
    arm(f,-1,[(-.207,.552,.002),(-.444,.58,.097),(-.514,.87,.18)],cream,hand=(.096,.123,.085))
    arm(f,1,[(.207,.57,.018),(.357,.442,.083),(.523,.564,.208)],cream)
    # Condenser mic, grille, shock mount and independent mesh pop filter.
    f.lathe([(0,0),(.036,0),(.041,.214),(.075,.244),(.075,.356),(.078,.465),(.06,.532),(0,.549)],
            (.544,.406,.225),color=[navy,navy,steel,navy,'526489',steel,steel],coat='metal',seg=24)
    for j in range(5):
        f.lathe([(.08,0),(.08,.009)],(.544,.768+j*.026,.225),color=navy,coat='rubber',seg=21)
    for y in (.653,.744): f.clay(hoop((.544,y,.225),.096,.012),steel,'metal',tris=372)
    for k in both:
        stroke(f,[(.544+k*.08,.651,.267),(.544+k*.102,.72,.261),(.544+k*.098,.766,.245)],.011,navy)
    stroke(f,[(.544,.63,.23),(.704,.695,.238),(.733,.871,.159)],.016,navy)
    f.lathe([(0,0),(.104,0),(.115,.012),(.113,.035),(.098,.044),(0,.044)],
            (.714,.972,.173),(-.66,0,1),['40516c',navy,navy,navy,'435370'],'rubber',squash=(1,1.16))
    stroke(f,[(.544,.41,.225),(.482,.287,.198),(.337,.296,.109),(.243,.407,.052)],.012,navy,n=18)


def ops(f):
    ash, coffee, tan, strip='8d7b74','433239','985432','c5ebff'
    vest=f.body(navy,wide=1.11,tall=1.08,coat='cloth',zones=[
        (block((0,.457,0),(.4,.028,.39)),strip,'satin'),(plane((0,.224,0),(0,1,0)),ash)])
    f.legs(ash,coffee,at=(.167,.214,0),size=1.1)
    f.bone('Tail',(-.159,.231,-.098))
    tail=limb([(-.13,.23,-.118),(-.347,.223,-.209),(-.524,.326,-.227),(-.651,.476,-.204)],
              [.074,.124,.149,.039])
    f.clay(tail,ash,'fur',[(block((x,y,-.21),(.054,.264,.3),.013,rot(z=a)),coffee)
                           for x,y,a in [(-.332,.24,-14),(-.513,.335,-40),(-.644,.474,-55)]],tris=1462)
    f.use('Hull')
    f.clay(hoop((0,.301,0),.271,.039,squash=(1,.858)),coffee,'rubber',tris=812)
    f.line(vest,[(0,.288,0),(0,.461,0),(0,.65,0)],.009,'a5b7cc','metal')
    tile(f,(0,.298,.245),(.071,.047,.019),brass)
    tile(f,(0,.299,.262),(.046,.025,.009),coffee,.008)
    for k in both:
        tile(f,(k*.192,.282,.198),(.088,.075,.044),tan,.019,y=k*21)
        tile(f,(k*.134,.524,.189),(.074,.034,.029),'445f88',.014,y=k*18)
        f.bead((k*.188,.268,.245),.012,brass)
    for i,c in enumerate([red,blue]):
        tile(f,(.163+i*.057,.379,.216),(.02,.071,.023),c,.016,z=7-14*i)
    arm(f,-1,[(-.218,.542,0),(-.408,.465,.058),(-.312,.348,.157)],ash,coffee)
    arm(f,1,[(.221,.54,.01),(.427,.511,.023),(.603,.692,.196)],ash,coffee)
    # Amber Fresnel lens with a separate protective cage.
    axis=(0,1,0)
    f.lathe([(0,0),(.159,0),(.169,.027),(.164,.074),(.138,.087),(.122,.353),(.139,.36),(.137,.391),(.093,.417),(0,.417)],
            (.615,.735,.221),axis,[coffee,brass,navy,brass,'ffa124',brass,coffee,navy,navy],'satin')
    for j in range(6):
        f.lathe([(.139-.003*j,0),(.145-.003*j,.015),(.138-.003*j,.031)],
                (.615,.835+j*.039,.221),color=['ffbf26','ff8409'],coat='glow',seg=24)
    for t in np.arange(5)*2*pi/5:
        stroke(f,[(.615+r*math.cos(t),y,.221+r*math.sin(t)) for r,y in [(.154,.793),(.132,1.12)]],.009,coffee,'metal',3)
    stroke(f,[(.537,1.14,.221),(.548,1.216,.221),(.682,1.216,.221),(.693,1.14,.221)],.017,coffee,n=14)
    # Wrap two dark eye patches around the cheek tufts.
    mask=join(.034,egg((.266,.927,.221),(.243,.119,.216),rot(z=-17)),
              egg((.18,.939,.296),(.127,.137,.147))).both()
    head=join(.037,egg((0,.993,0),(.408,.359,.346)),
              limb([(-.484,.839,0),(0,.859,0),(.484,.839,0)],[.014,.29,.014],[.019,.339,.019],(0,0,1)))
    f.head(ash,shape=head,neck=.678,zones=[(mask.grow(.039),milk),(mask,coffee)])
    f.ears('point',ash,coffee,at=(.263,1.186,0),size=1.06,tilt=13)
    f.eyes(at=(.179,.935),size=.072,iris='9a5c2c')
    muzzle(f,.834)
    f.brows(milk,at=(.179,1.102),size=.063,tilt=-14,thick=.019)


def planner(f):
    ginger, khaki, cocoa='ed902d','d39a54','825023'
    vest=f.body(khaki,tall=1.12,coat='cloth',zones=[
        (plane((0,.201,0),(0,1,0)),milk),(plane((0,.574,0),(0,-1,0)),white)])
    f.legs(ginger,milk,at=(.147,.232,0),size=1.12)
    f.tail('stub',milk)
    f.use('Hull')
    for k in both:
        f.line(vest,[(0,.463,0),(k*.096,.547,0),(k*.16,.61,0)],.017,cocoa)
        f.clay(plate([(0,0),(k*.143,.135),(k*.206,.1),(k*.139,-.04)],(0,.566,.175),.042,.009),white,'cloth',tris=370)
    for x in np.linspace(-.172,.172,11):
        f.line(vest,[(x,.221,0),(x,.32,0),(x,.437,0)],.004,'ebba77',n=8)
    for y in (.224,.254):
        f.line(vest,[(-.206,y,0),(0,y,0),(.206,y,0)],.007,cocoa)
    f.head(ginger,wide=1.16,tall=1.12,jowl=.98,y=.977,neck=.665,zones=[
        (join(.06,egg((0,.765,.227),(.486,.171,.271)),
              limb([(0,.852,.311),(0,1.164,.302),(0,1.34,.134)],[.114,.07,.093])),milk)])
    f.ears('point',ginger,'ff9e85',at=(.274,1.193,.01),size=1.31,tilt=9)
    f.eyes(at=(.186,.995),size=.066,iris='69291c')
    f.brows(milk,at=(.179,1.119),thick=.021)
    blush(f,.275,.9)
    muzzle(f,.873,milk,.326,1.05,'open')
    arm(f,-1,[(-.221,.536,0),(-.413,.357,.097),(-.556,.501,.297)],white,milk)
    tile(f,(-.39,.523,.321),(.205,.266,.028),cocoa,.024,t=636)
    tile(f,(-.39,.523,.349),(.187,.247,.012),milk)
    tile(f,(-.39,.768,.37),(.082,.034,.014),'738099')
    stroke(f,[(-.486,.63,.368),(-.312,.63,.368),(-.312,.488,.368),(-.486,.419,.368)],.008,navy)
    for x,y,c in [(-.483,.636,'ffbf26'),(-.314,.625,'63d6b2'),(-.429,.408,'ff8093')]:
        tile(f,(x,y,.377),(.062,.059,.01),c,.008)
        for i in range(2): tile(f,(x-.008,y+.014-.023*i,.388),(.037-.009*i,.005,.003),cocoa,.002,t=66)
    oval(f,(-.585,.493,.363),(.055,.079,.049),milk)
    arm(f,1,[(.211,.537,.026),(.379,.419,.116),(.27,.454,.339)],white,milk)
    f.lathe([(0,0),(.038,.053),(.038,.092),(.039,.41),(.042,.416),(.041,.502),(0,.502)],
            (-.151,.557,.408),(1,-.245,-.1),[ink,navy,'fff4db',navy,blue,navy],'satin',seg=16)


def spectacles(f, y, z, rim, lens):
    for k in both:
        f.lathe([(0,0),(.139,0),(.144,.034),(.128,.071),(.108,.074),(.098,.054),(.079,.076),(0,.091)],
                (k*.155,y,z),(k*.23,.18,1),[ink,ink,rim,rim,ink,lens,lens],
                ['rubber','rubber','metal','metal','rubber','glass','glass'],seg=28)
        stroke(f,[(k*.256,y,z+.005),(k*.39,y-.077,.097),(k*.367,y-.154,-.118),(k*.24,y-.192,-.201)],.033,'553939')
        stroke(f,[(k*.161-.043,y+.014,z+.081),(k*.161-.008,y+.058,z+.081)],.009,white,n=5)
    stroke(f,[(-.062,y,z+.014),(0,y+.019,z+.037),(.062,y,z+.014)],.019,rim)


def webbed(f, c, step=False):
    for k in f.sides('Foot',(.146,.233,0)):
        lift=.085 if step and k<0 else 0
        x=k*.158
        f.clay(limb([(x,.227,.0),(x,.064+lift,.012+lift*1.7)],[.049,.04]),c,'satin',tris=344)
        toes=[limb([(x,.042+lift,.017+lift*1.7),(x+j*.094,.037+lift*1.78,.184+lift*1.6-.029*abs(j))],
                   [.041,.032]) for j in [-1,0,1]]
        f.clay(join(.034,*toes).above(.002),c,'satin',tris=974)


def debug(f):
    yellow, orange, metal='ffcf32','f58413','345369'
    f.body(yellow,shape=egg((0,.456,-.046),(.332,.302,.311),rot(x=14)),coat='clay')
    webbed(f,orange)
    f.tail('stub',yellow,at=(0,.388,-.301))
    f.head(yellow,shape=egg((0,.941,.087),(.419,.391,.364)),neck=.657,coat='clay')
    for j in range(3):
        oval(f,(-.067+.085*j,1.307-.026*j,.071),(.056,.105-.012*j,.06),yellow,z=-26-j*11)
    f.eyes(at=(.177,.916),size=.069,iris='692521')
    blush(f,.251,.831)
    oval(f,(0,.79,.412),(.096,.06,.072),'c05413')
    oval(f,(0,.835,.437),(.117,.049,.105),orange)
    spectacles(f,1.204,.316,brass,'388a93')
    arm(f,-1,[(-.224,.514,.046),(-.36,.453,.071),(-.528,.551,.207)],yellow)
    f.lathe([(0,0),(.037,0),(.046,.026),(.044,.285),(.032,.324),(.009,.364),(0,.364)],
            (-.491,.407,.227),(-.24,1,0),[metal,metal,metal,'81a3b7',navy,cyan],'satin',seg=17)
    stroke(f,[(-.491,.407,.227),(-.414,.292,.129),(-.236,.352,.041)],.014,metal)
    wave=[(-.754,.825),(-.672,.825),(-.639,.934),(-.593,.751),(-.553,.875),(-.518,.825),(-.455,.825)]
    for w,c in [(.013,'2397ab'),(.008,cyan)]:
        f.wire([(x,y,.222-w) for x,y in wave],w,c,'glow',raw=True)
    arm(f,1,[(.234,.488,-.018),(.385,.419,.018),(.478,.502,.104)],yellow)
    stroke(f,[(.406,.321,.145),(.589,.811,.045)],.024,'9f602a')
    axis=(.48,.04,1)
    f.clay(hoop((.619,.927,.008),.156,.016,axis,squash=(.926,1.22)),brass,'metal',tris=874)
    bag=[(.157,0),(.149,-.09),(.096,-.232),(.055,-.281),(.001,-.298)]
    f.lathe(bag,(.619,.927,.008),axis,'c6e4ff','visor',seg=20,squash=(.926,1.22))
    for t in np.arange(8)*pi/4:
        stroke(f,[np.array([.619,.927,.008])+facing(axis)@[r*.926*math.cos(t),r*1.22*math.sin(t),d]
                  for r,d in bag],.004,'85b1d0',n=9)
    for r,d in bag[1:3]:
        f.lathe([(r,d),(r,d-.009)],np.array([.619,.927,.008]),axis,'85b1d0','satin',seg=20,squash=(.926,1.22))


def leaf_ears(f, outside, inside, y, span):
    for k in both:
        ear=limb([(k*span,y,0),(k*(span+.13),y+.069,-.035),(k*(span+.239),y+.114,-.027)],
                 [.062,.092,.02],[.046,.063,.018],(0,0,1))
        cup=ear.grow(-.029).move(y=-.003,z=.041)
        f.clay(ear.cut(cup,.012),outside,'clay',[(cup.move(z=-.023),inside)],tris=770)


def architect(f):
    cedar, tan, denim, hoof='ad6138','cf8c56','396898','543531'
    vest=f.body(denim,shape=egg((0,.478,0),(.296,.344,.236)),coat='cloth')
    f.legs(cedar,hoof,at=(.151,.214,0),size=1.03)
    f.tail('stub',cedar)
    f.use('Hull')
    for k in both:
        tile(f,(k*.15,.369,.194),(.076,.067,.021),'5088be',.014,y=k*18)
        f.bead((k*.153,.388,.217),.013,'c1d8e8')
    for y in (.283,.391,.498): f.bead((0,y,.235),.016,brass)
    f.line(vest,[(-.146,.662,0),(0,.502,0),(.218,.318,0)],.031,hoof)
    # Strapped blueprint roll with exposed white paper and drafting grid.
    start=np.array([-.486,.163,-.354])
    axis=unit((1,.841,0))
    for u in (.441,.846):
        f.lathe([(.104,0),(.104,.048)],start+axis*u,axis,hoof,'rubber',seg=24)
        stroke(f,[start+axis*(u+.024)+[0,0,.082],start+axis*(u+.024)+[0,0,.203]],.036,hoof,n=4)
    f.lathe([(0,0),(.112,.008),(.112,.053),(.098,.071),(.098,1.19),(.108,1.204),
             (.108,1.244),(.09,1.263),(.069,1.267),(.062,1.241),(0,1.241)],start,axis,
            [denim,milk,denim,blue,white,white,denim,milk,blue,navy],'satin',seg=24)
    for i in range(4):
        f.lathe([(.099,0),(.099,.009)],start+axis*(1.032+.041*i),axis,'98daff','satin',seg=20)
    arm(f,1,[(.212,.551,0),(.38,.384,.037),(.227,.362,.174)],cedar,hoof)
    arm(f,-1,[(-.214,.538,0),(-.39,.457,.091),(-.502,.591,.187)],cedar,hoof)
    tile(f,(-.513,.676,.227),(.069,.296,.02),'b9e1f4',.014,'metal',472,z=16)
    for j in range(12):
        v=.042*j-.212
        p=rot(z=16)@np.array([.035,v,.023])+(-.513,.676,.227)
        tile(f,p,(.025 if j%3==0 else .014,.005,.003),navy,.002,t=58,z=16)
    f.head(cedar,wide=1.01,tall=1.19,jowl=.35,y=1.015,neck=.704)
    leaf_ears(f,cedar,'6e3625',1.152,.292)
    f.eyes(at=(.161,1.049),size=.067,iris='542919')
    f.brows(hoof,at=(.155,1.154))
    snout=oval(f,(0,.871,.322),(.265,.186,.169),tan,t=1628)
    for k in both: f.pad(snout,(k*.127,.927,.329),.021,.039,'733419',tilt=-k*23)
    f.mouth('smile',on=snout,at=(0,.816),size=.128,thick=.011)
    for k in both:
        branches=[limb([(k*.198,1.255,0),(k*.394,1.371,-.02),(k*.57,1.404,-.037),
                        (k*.663,1.52,-.043),(k*.663,1.687,-.049)],[.071,.07,.087,.055,.031])]
        for x in (.331,.494):
            branches.append(limb([(k*x,1.375,-.019),(k*(x-.027),1.548,-.021)],[.058,.026]))
        f.clay(join(.027,*branches),'e7b877','clay',tris=1794)
        points=[(k*.607,1.463,.041),(k*.272,1.658,.019),(k*.301,1.435,.054)]
        f.wire(points,.008,'40cfe8','glow',raw=True)
        for p in points: f.bead(p,.029,cyan,'glow',rise=1)
        hub=(0,1.533,.054)
        f.wire([points[1],hub,points[2]],.007,'36aaca','glow',raw=True)
    f.bead(hub,.031,cyan,'glow',rise=1)


def data(f):
    honey, brown, hoof='ffbf3e','b46530','683728'
    neck=limb([(-.114,.393,-.039),(-.061,.853,-.013),(0,1.154,0)],[.243,.151,.195])
    trunk=join(.083,egg((-.101,.421,-.064),(.317,.295,.315)),neck)
    patches=[egg((k*x,y,z),(r,r*.916,r),rot(z=18*k)) for k in both for x,y,z,r in
             [(.119,.737,.041,.082),(.082,.917,.101,.069),(.108,.818,-.114,.076),(.255,.526,-.212,.116)]]
    f.body(honey,shape=trunk,zones=[(join(.004,*patches),brown)],coat='clay')
    for k in f.sides('Foot',(.174,.272,0)):
        for z in (-.227,.119):
            x=k*.171-.094
            if k==-1 and z>0: f.bone('PawR',(x,.287,z))
            f.clay(limb([(x,.331,z),(x,.059,z)],[.095,.068]).above(0),
                   honey,'clay',[(plane((0,.082,0),(0,1,0)),hoof)],tris=522)
    f.bone('Tail',(-.313,.341,-.158))
    stroke(f,[(-.32,.341,-.152),(-.509,.326,-.13),(-.583,.426,-.104)],.017,honey)
    oval(f,(-.601,.461,-.102),(.041,.077,.041),brown,z=29)
    f.use('Hull')
    for i,c in enumerate(['e85b49','fffbce','409bf6','a258ae','4fdfaf']):
        x=-.297+i*.089
        h=[.1,.147,.208,.115,.241][i]
        f.line(trunk,[(x,.362,0),(x,.362+h,0)],.03,c,'satin')
    f.line(trunk,[(-.34,.346,0),(-.136,.346,0),(.105,.346,0)],.008,brown)
    f.head(honey,wide=1.05,tall=1.06,jowl=.65,y=1.275,neck=1.069,coat='clay',zones=[
        (egg((.143,1.524,.174),(.082,.11,.13)),brown),(egg((-.085,1.561,.164),(.086,.101,.102)),brown)])
    leaf_ears(f,honey,'ee8762',1.409,.291)
    for k in both:
        stroke(f,[(k*.151,1.503,0),(k*.197,1.696,0)],.034,brown)
        oval(f,(k*.197,1.7,0),.069,'804122')
        f.pad(f.shape['head'],(k*.271,1.208,0),.042,.04,blue if k==-1 else 'f07b55')
    f.eyes(at=(.17,1.299),size=.066,iris='683021')
    f.brows(brown,at=(.176,1.401))
    nose=oval(f,(0,1.153,.288),(.227,.147,.139),'f8a452',t=1320)
    for k in both: f.pad(nose,(k*.092,1.204,.299),.018,.024,brown)
    f.mouth('open',at=(0,1.133),on=nose,size=.096)
    arm(f,1,[(.073,.675,0),(.286,.647,.02),(.413,.784,.047)],honey,hoof,hand=.09)
    oval(f,(.37,.787,.158),(.044,.062,.051),hoof,t=422)
    tile(f,(.55,.825,.161),(.206,.276,.031),navy,.029,t=694)
    tile(f,(.55,.825,.191),(.179,.233,.012),'0c425e')
    for j,h in enumerate([.051,.077,.096,.062,.141]):
        tile(f,(.432+j*.058,.635+h/2,.205),(.016,h/2,.005),['54ceb1','58c8ed','fdc665','ff9867','4cddae'][j],.004,t=108)
    pts=[(.411,.815,.212),(.494,.908,.212),(.576,.865,.212),(.686,.997,.212)]
    f.wire(pts,.012,cyan,'glow',raw=True)
    for p in pts: f.bead(p,.019,milk,'glow',seg=10)
    f.bead((.548,.57,.194),.013,'89a4b5')


def ai_dev(f):
    silver, shade, purple='c6c5d0','575671','312965'
    hoodie=f.body(purple,wide=1.16,tall=1.15,coat='cloth')
    f.legs(silver,at=(.162,.224,0),size=1.13)
    f.tail('brush',silver,shade,at=(.131,.235,-.129),size=.91)
    f.use('Hull')
    f.clay(hoop((0,.624,-.019),.27,.091,(0,1,.15)),'49418b','cloth',tris=1234)
    tile(f,(0,.332,.221),(.178,.073,.034),'463781',.03,'cloth',532)
    for k in both:
        stroke(f,[(k*.091,.6,.282),(k*.08,.512,.25),(k*.079,.434,.249)],.011,'bdb6ec')
        f.bead((k*.079,.431,.25),.016,brass)
    cheeks=[limb([(k*.28,.882,0),(k*.42,.838,.002),(k*.509,.86,.018)],
                 [.142,.073,.01]) for k in both]
    head=join(.025,egg((0,1.024,0),(.435,.365,.337)),egg((0,.911,.021),(.46,.262,.33)),*cheeks)
    stripes=[egg((.09*i,1.323,.204),(.027,.163-.04*abs(i),.084),rot(z=i*10)) for i in range(-2,3)]
    for k in both:
        stripes.extend(egg((k*.4,y,.174),(.12,.027,.124),rot(z=k*24)) for y in (.879,.955))
    f.head(silver,shape=head,neck=.707,zones=[(join(.001,*stripes),shade),
                                            (egg((0,.819,.268),(.36,.151,.219)),white)])
    f.ears('point',silver,'cb8992',at=(.292,1.213,0),size=1.18,tilt=4)
    f.eyes(at=(.176,.999),size=.083,wide=.954,kind='iris',iris='258ba8')
    f.brows(shade,at=(.182,1.126),tilt=16)
    snout=oval(f,(0,.89,.335),(.145,.088,.055),white)
    f.nose('bc6969',at=(0,.915),kind='triangle',on=snout)
    f.mouth('cat',on=snout,at=(0,.87),size=.068,thick=.009)
    for k in both:
        f.clay(limb([(k*.374,1.427,-.006),(k*.406,1.561,-.023),(k*.44,1.614,-.029)],
                    [.05,.022,.005]),shade,'fur',tris=401)
        tile(f,(k*.412,1.369,.042),(.074,.076,.026),brass,.012,'metal',t=322,z=-k*14)
        tile(f,(k*.412,1.369,.071),(.048,.049,.008),navy,.007,z=-k*14)
        for j in range(3):
            tile(f,(k*(.491-.009*j),1.315+.038*j,.045),(.023,.008,.01),'f8ca56',.004,t=76)
    arm(f,-1,[(-.224,.533,.0),(-.346,.401,.067),(-.166,.362,.22)],purple,silver,hand=.069)
    arm(f,1,[(.211,.56,0),(.408,.44,.054),(.608,.592,.138)],purple,silver,hand=(.134,.082,.108))
    # A small assembly of eight bevelled dies with luminous gaps.
    center=np.array([.681,.887,.157])
    R=rot(x=21,y=-29,z=-8)
    f.clay(block(center,(.113,.113,.113),.009,R),cyan,'glow',tris=510)
    for a in both:
        for b in both:
            for c in both:
                f.clay(block(center+R@np.array([a,b,c])*.062,(.057,.057,.057),.01,R),
                       fade((.71,'174bea'),(1.02,'57eaff')),(.25,.13,.24),tris=267)


def video(f):
    ivory, orange, sea='fff1dc','ff9a24','1d4f8d'
    f.body(ivory,shape=egg((0,.498,-.037),(.337,.332,.29)))
    webbed(f,orange)
    f.tail('brush',ivory,at=(.114,.286,-.204),size=.8)
    f.use('Hull')
    f.clay(hoop((0,.647,-.016),.278,.052,squash=(1,.91)),sea,'cloth',tris=1100)
    f.clay(hoop((0,.662,-.016),.312,.014,squash=(1,.91)),milk,'cloth',tris=640)
    for k in both:
        f.clay(limb([(0,.61,.281),(k*.049,.526,.307),(k*.117,.435,.291)],
                    [.031,.049,.015],[.017,.023,.009],(0,0,1)),sea,'cloth',tris=428)
    oval(f,(0,.617,.283),.05,'397cb8')
    f.head(ivory,wide=1.025,tall=1.136,y=1.019,neck=.713)
    cap(f,red,True)
    f.eyes(at=(.167,1.084),size=.071,iris='553126')
    blush(f,.257,1.007)
    # The throat pouch supports the hinged clapper. Black/white inlaid stripes wrap the edges.
    oval(f,(0,.846,.291),(.294,.16,.228),orange,t=1856)
    for i in (0,1):
        center=np.array([0,.834+i*.099,.441])
        turn=rot(z=7*i)
        f.clay(block(center,(.315,.034,.094),.016,turn),'202437','rubber',tris=964)
        for x in np.linspace(-.254,.254,5):
            strip=plate([(-.045,-.031),(.017,-.031),(.045,.031),(-.017,.031)],(x,0,.094),.006,.002)
            f.clay(strip.turn(turn,(0,0,0)).move(*center),milk,'satin',tris=162,h=.002)
    f.bead((-.288,.869,.539),.019,brass,'metal')
    arm(f,-1,[(-.245,.512,0),(-.427,.426,.081),(-.518,.674,.159)],ivory)
    arm(f,1,[(.229,.523,0),(.402,.416,.102),(.462,.479,.254)],ivory)
    for k in both:
        f.use('PawL' if k==1 else 'PawR')
        x,y,z=(.462,.479,.254) if k==1 else (-.518,.674,.159)
        for dx,dy in [(0,.202 if k==-1 else .138),(-k*.186,0)]:
            f.clay(limb([(x,y,z),(x+dx,y+dy,z+.048)],[.053,.034]),ivory,'clay',tris=496)
        for j in (0,1):
            oval(f,(x+k*.05,y-.037*j,z+.052),(.056,.031,.046),milk,t=264)


def research(f):
    sand, brown, jade, mist='ba7546','6e3929','0ae7af','87dfeb'
    coat=f.body(white,wide=1.22,tall=1.15,coat='cloth',zones=[
        (block((0,.447,.246),(.139,.389,.176),.046),sand)])
    f.legs(brown,at=(.164,.235,0),size=1.11)
    f.use('Hull')
    for k in both:
        f.clay(plate([(0,0),(.14*k,.187),(.048*k,.215),(.095*k,.269),(-.042*k,.307)],
                     (.124*k,.327,.228),.044,.008,front=(k*.38,0,1)),'d4e2f3','cloth',tris=538)
    tile(f,(.22,.332,.17),(.079,.055,.021),'e6f0ff',.011,y=27)
    f.bead((.223,.473,.207),.033,'1e9f96')
    # The rack moves with the same broad, flat tail as the vials.
    f.bone('Tail',(.134,.232,-.136))
    f.clay(limb([(.103,.203,-.104),(.377,.125,-.209),(.621,.157,-.207),(.761,.24,-.196)],
                [.106,.151,.122,.033],[.089,.082,.066,.031],(0,1,0)),sand,'clay',tris=1246)
    for j,c in enumerate(['39d5ff','90f433']):
        base=(.463+.13*j,.145,-.119)
        f.lathe([(0,0),(.034,.009),(.049,.043),(.049,.211),(.055,.214),(.055,.235),(.04,.236),(.038,.256),(0,.256)],
                base,(.16,1,0),[mist,c,c,mist,mist,mist,brass,brown],'satin',seg=18)
        f.lathe([(.051,0),(.052,.034)],(base[0]+.011,.215,-.119),(.16,1,0),brown,'rubber',seg=16)
    stroke(f,[(.434,.222,-.144),(.522,.202,-.07),(.641,.23,-.141)],.021,brown)
    arm(f,1,[(.229,.522,0),(.364,.422,.058),(.235,.375,.21)],white,brown,hand=.076)
    arm(f,-1,[(-.236,.523,0),(-.429,.525,.072),(-.541,.773,.147)],white,brown)
    pos=(-.629,.472,.237)
    oval(f,(-.561,.78,.277),(.047,.053,.042),brown,t=382)
    flask=[(0,0),(.14,0),(.166,.016),(.171,.047),(.069,.28),(.06,.32),(.06,.456),(.08,.46),(.08,.493),(.058,.501),(.05,.483)]
    f.lathe(flask,pos,color=mist,coat='visor',seg=32)
    f.lathe([(0,.012),(.127,.012),(.153,.027),(.157,.047),(.09,.197),(.076,.205),(0,.205)],
            pos,color='0cc990',coat=(.21,.09,.18),seg=28)
    for j in [0,.456]:
        f.clay(hoop((pos[0],pos[1]+j+.016,pos[2]),.069 if j else .149,.01),mist,'glass',tris=420)
    for i,(x,y,r) in enumerate([(-.64,1.036,.027),(-.585,1.123,.037),(-.684,1.159,.018),
                               (-.68,.56,.019),(-.626,.63,.027),(-.58,.573,.011)]):
        oval(f,(x,y,.237 if i<3 else .372),r,jade if i<3 else 'c4ff99','glow',t=172)
    stroke(f,[(-.682,.873,.267),(-.688,.778,.273),(-.769,.577,.298)],.012,'ddfffb')
    f.head(sand,wide=1.174,tall=1.107,jowl=1,y=.982,neck=.69,zones=[
        (egg((0,.787,.222),(.471,.153,.288)),milk)])
    f.ears('round',brown,sand,at=(.355,1.069,-.007),size=.89)
    f.eyes(at=(.167,.977),size=.063,iris='432322')
    muzzle(f,.864,milk,.327,1.06,'open')
    for k in both:
        for j in both:
            stroke(f,[(k*.115,.852,.39),(k*.214,.854+j*.024,.374),(k*.317,.838+j*.053,.321)],
                   [.007,.005,.002],brown)
    spectacles(f,1.222,.249,'93abc6','76adb9')


def operations(f):
    black, orange, saffron='222a42','ff601a','ffb911'
    body=f.body(black,wide=1.21,tall=1.082,deep=1.16,belly=milk)
    webbed(f,orange,True)
    f.use('Hull')
    f.line(body,[(-.144,.639,0),(-.187,.578,0),(-.094,.459,0),(.052,.341,0),(.215,.281,0)],.029,saffron)
    tile(f,(.297,.284,.165),(.158,.13,.077),saffron,.042,'clay',692,y=18,z=-9)
    tile(f,(.314,.334,.226),(.163,.075,.041),'ffca3e',.032,'clay',632,y=18,z=-9)
    f.bead((.334,.31,.27),.027,'ae632e','metal')
    f.tail('brush',black,at=(.122,.235,-.142),size=.95)
    f.head(black,wide=1.105,tall=1.154,y=.987,neck=.667,zones=[
        (egg((.186,.979,.25),(.202,.263,.212),rot(z=16)).both(.051),milk)])
    f.eyes(at=(.192,1.013),size=.064,iris='873422')
    for k in both:
        f.pad(f.shape['head'],(k*.188,1.127,0),.025,.038,'6083a6',tilt=k*16)
    # Broad hooked bill with three inlaid colours and a smiling gape.
    oval(f,(0,.834,.318),(.14,.076,.14),'d83a17')
    bill=limb([(0,.935,.285),(0,.925,.422),(-.025,.849,.57)],
              [.133,.108,.026],[.144,.117,.026],(1,0,0))
    f.clay(bill,orange,'satin',[(plane((0,0,.421),(0,0,1)),saffron),
                              (block((0,1,.374),(.23,.19,.028)),navy)],tris=1698)
    for k in both: f.bead((k*.134,.867,.343),.025,brass)
    arm(f,-1,[(-.211,.5,0),(-.399,.427,.061),(-.588,.706,.166)],black)
    tile(f,(-.574,.765,.17),(.032,.087,.037),saffron,.02,z=10)
    profile=[(0,0),(.077,0),(.091,.03),(.091,.162),(.107,.202),(.174,.362),
             (.203,.411),(.211,.438),(.201,.463),(.176,.465),(.162,.423),(.083,.214),(0,.209)]
    base=np.array([-.458,.838,.15])
    axis=unit((-.755,.254,.654))
    f.lathe(profile,base,axis,[red,red,orange,red,milk,milk,red,red,orange,milk,'f7cc94','cc6227'],'satin',seg=36)
    f.lathe([(0,.208),(.039,.208),(.05,.358),(.028,.385),(0,.385)],base,axis,orange,'satin',seg=20)
    f.bone('PawL',(.23,.553,-.01))
    for j in range(3):
        f.clay(limb([(.213,.565,0),(.396,.471-.029*j,.024),(.637-.048*j,.441-.057*j,-.075)],
                    [.091,.081,.024],[.052,.069,.021],(0,0,1)),black,'clay',tris=617)


def builder(f):
    coal, earth, yellow, steel = '543636','815444','ffb600','bdcee3'
    vest=f.body('de6727',wide=1.09,tall=1.1,coat='cloth',zones=[
        (block((0,.424,0),(.4,.029,.3)),milk),(plane((0,.228,0),(0,1,0)),coal)])
    for k in both:
        f.line(vest,[(k*.04,.246,0),(k*.045,.48,0),(k*.163,.609,0)],.019,navy)
        tile(f,(k*.174,.31,.19),(.088,.071,.036),navy,.02,y=k*25)
        tile(f,(k*.177,.349,.219),(.081,.02,.018),brass,.012,y=k*25)
    f.legs(earth,coal,size=1.09,at=(.145,.227,0))
    f.head(earth,wide=1.15,tall=1.06,y=.958,jowl=1,neck=.68,
           zones=[(egg((0,.795,.25),(.39,.182,.276)),'ffcda2')])
    f.eyes(at=(.19,.983),size=.065,iris='973913')
    f.brows(coal,at=(.19,1.088),tilt=-12)
    nose=oval(f,(0,.89,.344),(.163,.127,.15),'ffd5ad',t=966)
    oval(f,(0,.935,.472),(.097,.064,.059),'e47668','satin')
    f.mouth('smile',at=(0,.847),size=.068,on=nose,thick=.01)
    for k in both:
        for j in both:
            stroke(f,[(k*.155,.864,.328),(k*.26,.858+j*.022,.331),(k*.354,.865+j*.039,.314)],
                   [.008,.006,.002],coal,n=7)
    # Moulded hard hat with a raised crown, brim and reflective front badge.
    f.clay(egg((0,1.14,0),(.448,.329,.397)).above(1.153,.022),yellow,'satin',tris=1480)
    oval(f,(0,1.158,.051),(.482,.044,.467),'ffc128','satin',t=904)
    f.clay(egg((0,1.161,0),(.069,.334,.415)).above(1.171,.017),'ffcc2d','satin',tris=710)
    tile(f,(0,1.258,.389),(.096,.064,.017),milk,.015,x=-16)
    for w,h in [(.049,.014),(.014,.048)]: tile(f,(0,1.26,.408),(w,h,.008),navy,.006,x=-16)
    arm(f,-1,[(-.208,.549,0),(-.407,.414,.033),(-.367,.321,.171)],earth,'efab78')
    arm(f,1,[(.206,.541,0),(.4,.461,.077),(.448,.694,.246)],earth,'ffc893')
    # Open jaw, recessed shaft and hanging eye share the raised paw.
    tile(f,(.453,.736,.192),(.066,.413,.047),steel,.037,'satin',526,z=-20)
    tile(f,(.453,.736,.24),(.027,.304,.008),'6c7995',.007,z=-20)
    f.clay(hoop((.31,.354,.2),.073,.031,axis=(0,0,1)),steel,'satin',tris=528)
    jaw=[(-.072,-.149),(-.16,-.056),(-.169,.049),(-.113,.16),(-.081,.168),
         (-.08,.006),(-.008,-.048),(.084,-.003),(.087,.166),(.119,.158),(.172,.059),(.17,-.041),(.078,-.147)]
    f.clay(plate(jaw,(.591,1.104,.193),.109,.022,up=(.33,1,0)),steel,'satin',tris=1172)
    for i in range(3): oval(f,(.391+i*.048,.724-.017*i,.315),(.025,.06,.028),milk,t=160,z=-17)


def painter(f):
    wool, apricot, cocoa, mint='fff4db','f4bc97','6c3a36','3ba7a2'
    f.body(mint,tall=1.12,belly='a2e6cf',coat='cloth')
    f.legs(wool,cocoa,size=1.01)
    f.tail('stub',wool)
    f.head('ffd6aa',wide=1.06,tall=1.07,y=.951,neck=.66)
    f.eyes(at=(.156,.929),size=.064,iris='773727',lash=True)
    blush(f,.23,.842)
    muzzle(f,.83,wool,.333,.83,'cat')
    for k in both:
        oval(f,(k*.405,.997,0),(.168,.096,.067),apricot,t=590,z=-k*29)
        oval(f,(k*.427,.988,.045),(.103,.051,.029),'e28f7f',t=282,z=-k*29)
    # Two offset rings of curls frame the face and close the wool at the nape.
    for j in range(11):
        a=j*2*pi/11
        oval(f,(.319*math.sin(a),1.182+.062*math.cos(a),.266*math.cos(a)),
             (.143,.154+.022*math.cos(3*a),.137),wool,t=488)
    oval(f,(0,1.286,0),(.302,.161,.257),wool,t=741)
    for j in range(7):
        a=j*pi/6
        oval(f,(.315*math.cos(a),.972+.041*math.sin(a),-.255*math.sin(a)),
             (.121,.16,.143),wool,t=360)
    for k in both:
        oval(f,(k*.316,.911,.156),(.102,.113,.096),wool,t=354)
        oval(f,(k*.245,.781,.126),(.089,.088,.099),wool,t=310)
    swatches=['ff5c77','ffa429','ffdf52','36c8b0','4973d7','a565d9']
    for j,c in enumerate(swatches[:4]):
        a=.59*j-.46
        tile(f,(.237+.107*math.sin(a),1.156+.107*math.cos(a),.349+j*.013),
             (.037,.12,.012),c,.011,t=160,z=-a*180/pi)
    f.bead((.241,1.17,.405),.029,milk)
    arm(f,-1,[(-.2,.54,.01),(-.337,.393,.102),(-.426,.47,.247)],wool,cocoa)
    at=(-.414,.54,.29)
    palette=egg(at,(.286,.183,.046),rot(z=-16)).cut(egg((-.283,.493,.31),(.049,.047,.09)),.01)
    f.clay(palette,'d38840','wood',tris=1350)
    for j,c in enumerate(swatches):
        a=.16+j*.64
        x,y=-.412-.228*math.cos(a),.54+.128*math.sin(a)+.063*math.cos(a)
        oval(f,(x,y,.326),(.045,.038,.024),c,'gloss',t=224)
    arm(f,1,[(.2,.541,.012),(.357,.416,.061),(.465,.586,.137)],wool,cocoa)
    f.lathe([(0,0),(.034,0),(.04,.084),(.04,.424),(.045,.441),(.045,.495),
             (.036,.503),(.028,.576),(0,.641)],(.4,.352,.163),(.282,1,.01),
            [navy,red,navy,brass,white,brass,navy,cyan],'satin',seg=22)


def reader(f):
    coal, brown, cream='272234','a46239','fff3df'
    vest=f.body(brown,tall=1.11,wide=1.06,coat='cloth')
    for x in np.linspace(-.182,.182,11):
        f.line(vest,[(x,.236,0),(x,.337,0),(x,.496,0)],.006,'c8824d',n=9)
    for k in both:
        f.line(vest,[(0,.462,0),(k*.103,.545,0),(k*.165,.615,0)],.018,cream)
    f.legs(coal,size=1.08)
    f.tail('stub',cream)
    f.head(cream,wide=1.17,tall=1.13,y=.99,neck=.679,zones=[
        (egg((.182,.988,.251),(.133,.17,.164),rot(z=32)).both(),coal)])
    f.ears('round',coal,at=(.283,1.217,.002),size=1.13)
    f.eyes(at=(.171,1.009),size=.067,iris='a45725')
    muzzle(f,.864,cream,.344,.85,'smile')
    for k in both:
        f.clay(hoop((k*.176,1.009,.356),.151,.016,axis=(k*.19,.04,1)),brass,'satin',tris=628)
        stroke(f,[(k*.323,1.028,.327),(k*.43,1.01,.115),(k*.391,1.043,-.024)],.014,brown)
    stroke(f,[(-.029,1.012,.381),(0,1.033,.399),(.029,1.012,.381)],.013,brass)
    arm(f,-1,[(-.197,.533,.01),(-.383,.413,.081),(-.551,.45,.254)],coal)
    for k in both:
        x=-.337+k*.136
        tile(f,(x,.538,.302),(.154,.195,.027),'79382a',.021,t=457,y=-k*19)
        tile(f,(x,.544,.339),(.143,.179,.018),cream,.016,t=394,y=-k*19)
        for j in range(5):
            tile(f,(x,.649-j*.047,.361),(.091 if j!=4 else .052,.006,.004),brown,.003,t=72,y=-k*19)
    stroke(f,[(-.322,.706,.312),(-.326,.476,.324),(-.32,.302,.358)],.014,red)
    oval(f,(-.59,.474,.402),(.057,.081,.046),coal)
    arm(f,1,[(.2,.539,0),(.35,.414,.09),(.451,.536,.205)],coal)
    stroke(f,[(.377,.36,.237),(.47,.562,.237),(.674,1.021,.237)],[.003,.021,.008],brass)
    f.clay(leaf((.478,.62,.222),(.709,1.113,.222),.106,.033,bend=.035), '258b93','satin',tris=858)
    for j in range(4):
        stroke(f,[(.521+.031*j,.694+.069*j,.26),(.612+.028*j,.729+.069*j,.252)],
               [.01,.002],'77eedb',n=4)


def qa(f):
    jade, sky, coal='009759','70c5f2','2e2938'
    vest=f.body(sky,tall=1.09,coat='cloth',zones=[
        (block((0,.324,0),(.3,.024,.31)),white),(plane((0,.223,0),(0,1,0)),white)])
    f.line(vest,[(0,.224,0),(0,.471,0),(0,.646,0)],.009,navy)
    tile(f,(-.148,.453,.205),(.065,.04,.019),white,.012,y=-19)
    f.legs(white,coal,at=(.156,.231,0),size=1.05)
    f.tail('brush',white,coal,at=(-.123,.228,-.14))
    spots=[(egg((x,y,z),r),coal) for x,y,z,r in
           [(-.31,1.176,.15,.092),(.17,1.282,-.14,.092),(-.12,1.13,-.317,.131),(.26,.891,-.25,.116),(-.266,.863,-.21,.069)]]
    check=limb([(.049,1.017,.32),(.159,.922,.312),(.31,1.155,.218)],
               [.036,.088,.04],[.116,.148,.155],(0,0,1))
    f.head(white,wide=1.13,tall=1.155,y=.998,jowl=.88,neck=.69,zones=spots+[(check,jade)])
    f.ears('droop',coal,at=(.344,1.123,-.01),size=1.04)
    f.eyes(at=(.164,.985),size=.066,iris='63382a')
    f.brows(coal,at=(.162,1.116),tilt=16)
    blush(f,.258,.887)
    muzzle(f,.863,white,.34,.96,'open')
    arm(f,-1,[(-.21,.549,0),(-.393,.461,.123),(-.309,.547,.285)],white)
    oval(f,(-.353,.653,.288),(.053,.094,.06),white,z=18)
    arm(f,1,[(.207,.544,0),(.413,.518,.104),(.559,.725,.226)],white)
    tile(f,(.546,.889,.296),(.208,.264,.032),navy,.026,t=632)
    tile(f,(.546,.89,.328),(.183,.235,.014),white,.013,t=347)
    tile(f,(.546,1.119,.354),(.095,.046,.017),'7285a4',.016)
    tile(f,(.546,1.123,.371),(.053,.014,.009),milk,.008)
    for i,c in enumerate([jade,red,jade]):
        y=1.007-.111*i
        f.wire([(.403,y,.351),(.443,y-.035,.352),(.506,y+.041,.35)],.016,c,raw=True)
        tile(f,(.602,y,.352),(.074,.011,.008),navy,.007,t=104)
    oval(f,(.532,.661,.336),(.078,.052,.05),white)


lead = globals()[key]
