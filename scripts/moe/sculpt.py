"""Set MOE to the suffix of a cast ID and build with figure.mjs --pack moe --part lead."""
import os
import json
from pathlib import Path
from figurekit import *

key = os.environ['MOE']
pack = json.loads((Path(__file__).resolve().parents[2] / 'casts/moe/cast.json').read_text(encoding='utf8'))
CAST = next(row for row in pack['figures'] if row['lead']['id'] == 'moe-' + key)
DETAIL = .55
both = (-1, 1)
skin, milk, snow, gold = 'ffd7be', 'fff3dd', 'f5f5ff', 'ffbc42'
coal, navy, steel, cyan, blue = '272438', '29345e', 'acb9d0', '58f6ff', '3859ff'
silk = (.46, .025, 0)


def orb(f, p, r, c, coat='clay', t=320, **angles):
    return f.clay(egg(p,r,rot(**angles)),c,coat,tris=t)


def box(f, p, r, c, edge=.012, coat='satin', t=180, **angles):
    return f.clay(block(p,r,edge,rot(**angles)),c,coat,tris=t)


def line(f, pts, r, c, coat='satin', n=9):
    f.wire(pts,r,c,coat,n=n,sides=6)


def surface(f, grid, paint, coat):
    # Closed cross sections with shared normals along the seam.
    rows, cols, _ = grid.shape
    tangent = np.roll(grid,-1,axis=1)-np.roll(grid,1,axis=1)
    normal = np.cross(tangent,np.gradient(grid,axis=0))
    normal *= np.where((normal*(grid-grid.mean(axis=1,keepdims=True))).sum(axis=2,keepdims=True)<0,-1,1)
    p,n = grid.reshape(-1,3),normal.reshape(-1,3)
    n /= np.maximum(1.e-9,np.linalg.norm(n,axis=1)[:,None])
    i = np.arange((rows-1)*cols)
    j = np.where(i%cols==cols-1,i-cols+1,i+1)
    tri = np.vstack([np.stack([i,j,j+cols],1),np.stack([i,j+cols,i+cols],1)])
    f.add(p,n,tri,paint(p,n) if callable(paint) else paint,coat)


def lock(f, pts, widths, c, depth=.74, coat=silk, n=18, seg=10):
    """Sweep an oval section down a curl. Transport its axes over the crown."""
    path=curve(pts,n)
    tangents=np.gradient(path,axis=0)
    front=np.array([0.,0.,1.])
    if abs(unit(tangents[0])[2])>.86: front=np.array([0.,1.,0.])
    a=np.arange(seg)[:,None]*2*pi/seg
    rows=[]
    for p,d,r in zip(path,tangents,profile(widths,np.linspace(0,1,n))):
        side=unit(np.cross(d,front))
        front=unit(np.cross(side,d))
        rows.append(p+r*(side*np.cos(a)+front*depth*np.sin(a)))
    surface(f,np.stack(rows),c,coat)


def bow(f,x,y,z,c,size=1):
    for k in both:
        orb(f,(x+k*.067*size,y+.012*size,z),np.array([.078,.057,.032])*size,c,'cloth',212,z=k*19)
        box(f,(x+k*.065*size,y-.071*size,z-.012),np.array([.037,.086,.018])*size,c,
            .012,'cloth',148,z=k*34)
    orb(f,(x,y,z+.019),.041*size,c,t=206)


def jewel(f,p,r,count=4,c=gold,coat='satin'):
    f.clay(plate(star(r,count,.38),p,r*.39,r*.088),c,coat,tris=480,h=max(.0027,r*.043))


def expression(f, iris, mouth='open', smile=False):
    face=f.head(skin,shape=join(.105,egg((0,1.128,.02),(.442,.408,.375)),
                 egg((0,1.018,.061),(.409,.275,.352))),neck=.749,coat='skin')
    for k in both:
        orb(f,(k*.41,.983,.025),(.061,.084,.045),skin,t=240)
        x=.176*k
        if smile:
            f.line(face,[(x-k*.089,.984,0),(x,1.035,0),(x+k*.095,1.006,0)],
                   [.006,.019,.009],'452532',lift=.006,n=12)
        else:
            eye=iris if isinstance(iris,str) else iris[k==1]
            # The whites and upper lashes close along the same track as the iris.
            start=len(f.l)
            f.pad(face,(x,1.017,0),.115,.097,'fff9f6',dome=.001,lift=.002,seg=26)
            f.line(face,[(x-k*.098,1.045,0),(x-k*.048,1.105,0),(x+k*.025,1.118,0),
                         (x+k*.096,1.087,0),(x+k*.133,1.103,0)],
                   [.004,.012,.017,.016,.002],'392033',lift=.007,n=17)
            for i in range(start,len(f.l)):
                p=f.v[i].copy()
                p[:,1]=.99+2.25*(p[:,0]-x)**2
                p=land(face,p,(0,0,1))
                f.l[i]=np.stack([p[:,1],p[:,2]+.005,np.ones(len(p))],1).astype(F)
            f.eyes(at=(.175,1.019),size=.099,wide=.835,kind='iris',iris=eye,
                   light=tuple(mix(eye,'fff5ed',.58)),only=k,spark=.97)
        f.pad(face,(k*.259,.919,0),.056,.027,
              lambda r,a,u,v: mix('ff8584',skin,r*r),'skin',seg=22)
    f.brows('75424b',at=(.173,1.162),size=.061,tilt=8,thick=.007)
    f.mouth(mouth,at=(0,.908),size=.055 if mouth=='open' else .045,color='a13d43',thick=.006,tongue='ff8c81')


def hair(f,c,accent=None,style='bob'):
    accent=accent or c
    # A round cap behind the cheeks. A second dome carries the parted fringe.
    for center,radii,tris in [((0,1.162,-.119),(.502,.456,.377),1630),
                              ((0,1.348,.009),(.445,.265,.39),1250)]:
        split=[(plane((0,0,0),(-1,0,0)),accent)] if key=='glm' else []
        f.clay(egg(center,radii),c,silk,split,tris=tris)
    for k in both:
        col=accent if key=='glm' and k==1 else c
        def curl(pts,w,paint=col,**opts):
            lock(f,[(k*x,y,z) for x,y,z in pts],w,paint,**opts)
        if style=='long':
            for j in range(3):
                x=.124+j*.143
                curl([(x*.25,1.521,-.22),(x,1.24,-.4+j*.093),(x*.97,.842,-.356+j*.106),
                      (x+.069,.613,-.336+j*.119),(x+.123,.382,-.304+j*.108),
                      (x+.06,.254+j*.024,-.262+j*.113),(x-.049,.235+j*.033,-.175+j*.091)],
                     [.011,.16,.149,.156,.125,.071,0],col if j!=2 else accent,n=26)
            curl([(.341,1.32,.104),(.414,.983,.117),(.403,.735,.069),
                  (.566,.521,.141),(.563,.412,.196),(.472,.391,.212),(.445,.452,.22)],
                 [.016,.091,.082,.076,.059,.035,0],n=24)
        else:
            for j in range(3):
                x=.11+.151*j
                curl([(x*.42,1.481,-.257),(x,1.119,-.394+.135*j),(x+.052,.897,-.356+.148*j),
                      (x+.044,.783+j*.032,-.263+.139*j),(x-.05,.748+j*.03,-.19+.147*j)],
                     [.061,.151,.124,.082,0],col if j!=2 or key=='glm' else accent)
        # Sculpt the hairline from crown to temples and curl the cheek pieces inward.
        curl([(.014,1.608,.079),(.282,1.495,.1),(.427,1.313,.051),
              (.471,1.133,.049),(.54,1.092,.008),(.595,1.122,.002)],
             [.007,.09,.096,.073,.035,0],n=21)
        curl([(.255,1.379,.224),(.38,1.171,.202),(.377,.973,.204),
              (.328,.877,.245),(.265,.867,.289)],
             [.047,.089,.081,.049,0],accent if key in ('anti','gemini') else col)
        curl([(.014,1.576,.161),(.194,1.427,.339),(.303,1.248,.324),
              (.385,1.151,.267),(.479,1.144,.191)],
             [.035,.135,.119,.071,0],n=22)
    if key=='kimi':
        for i in range(-2,3):
            x=i*.104
            lock(f,[(x*.47,1.562,.186),(x*.87,1.377,.385),(x,1.22,.415-.012*i*i),
                    (x+.025,1.167-.014*(i==0),.394-.012*i*i)],[.02,.099,.078,.004],c,.55)
    else:
        lock(f,[(-.028,1.585,.143),(-.071,1.43,.36),(-.118,1.246,.408),(-.218,1.158,.383)],
             [.039,.114,.085,0],c,.62,n=20)
        lock(f,[(.013,1.587,.135),(.044,1.439,.361),(.061,1.231,.431),(.141,1.133,.404)],
             [.035,.129,.113,0],accent if key=='anti' else c,.69,n=23)


def frock(f, cloth, trim, hem=.255, radius=.343, folds=12):
    # Scalloped, flared hem with a contrasting binding.
    a=np.arange(72)*2*pi/72
    for h0,h1,c in [(hem,hem+.023,trim),(hem+.023,.472,cloth)]:
        rows=[]
        for h in np.linspace(h0,h1,3 if c==trim else 7):
            t=(.472-h)/(.472-hem)
            r=.184+(radius-.184)*t**1.36+.015*t*np.cos(folds*a)
            rows.append(np.stack([r*np.sin(a),h+.009*t*np.cos(folds*a),.795*r*np.cos(a)],1))
        surface(f,np.stack(rows),c,'cloth')
    f.lathe([(0,0),(radius-.012,0),(radius-.005,.014)],(0,hem+.002,0),
            color=trim,coat='cloth',squash=(1,.795),seg=36)


def uniform(f,c,shoe,sole,sock=snow,skirt=None):
    f.body(c,shape=egg((0,.54,0),(.196,.235,.154)),coat='cloth')
    orb(f,(0,.699,.005),(.109,.106,.095),skin,t=262)
    if skirt: frock(f,*skirt)
    for k in f.sides('Foot',(.113,.294,0)):
        x=.113*k
        f.lathe([(0,0),(.087,.004),(.079,.19),(.086,.202),(.086,.225),(.081,.23),
                 (.091,.36),(0,.367)],(x,.005,0),color=[shoe,sock,sock,sock,sock,skin,skin],coat='clay',seg=20)
        f.lathe([(0,0),(.089,0),(.101,.018),(.101,.04),(.1,.069),(.079,.11),(.064,.117),(0,.119)],
                (x,0,.042),color=[sole]*3+[shoe]*4,coat='rubber',squash=(1,1.4),seg=20)
        box(f,(x,.109,.086),(.072,.017,.023),shoe,.013,t=132)
        f.bead((x+k*.038,.111,.108),.016,gold,seg=9)
    f.use('Hull')


def sleeve(f,k,elbow,palm,c,cuff,glove=skin,size=.08):
    start=(k*.15,.628,0)
    f.bone('PawL' if k==1 else 'PawR',start)
    axis=unit(np.subtract(palm,elbow))
    end=np.subtract(palm,.04*axis)
    f.clay(limb([start,elbow,end],[size*.88,size,size*.83]),c,'cloth',tris=673)
    f.lathe([(size*.91,0),(size*1.03,.014),(size*1.03,.067),(size*.86,.074),(0,.074)],
            end-axis*.064,axis,cuff,'cloth',seg=15)
    orb(f,palm,(.069,.073,.069),glove,t=374)
    orb(f,np.add(palm,(-k*.033,.038,.033)),.032,glove,t=174)


def claude(f):
    choc,fur='543034',fade((.26,'ca4826'),(.806,'ea683a'),(1.4,'f98155'),(1.65,'ffb187'))
    uniform(f,coal,choc,coal,skirt=(coal,gold))
    for k in both:
        box(f,(k*.065,.646,.142),(.069,.055,.018),milk,.015,z=k*32)
        sleeve(f,k,(k*.287,.463,.078),(k*.165,.493,.344),snow,coal)
    f.use('Hull')
    # Thick gilded covers, inset page block and raised corner protectors.
    for d,w,h,c in [(.207,.175,.207,choc),(.246,.166,.199,milk),(.293,.178,.208,'693329')]:
        box(f,(0,.54,d),(w*.87,h*.85,.031),c,.016,'wood',342)
    for k in both:
        for j in both:
            box(f,(.126*k,.54+.15*j,.325),(.029,.029,.009),gold,.006,t=98)
        line(f,[(k*.126,.39,.325),(k*.126,.69,.325)],.005,gold,n=3)
        line(f,[(-.126,.54+.15*k,.325),(.126,.54+.15*k,.325)],.005,gold,n=3)
    jewel(f,(0,.54,.335),.085)
    expression(f,'bf5027','smile')
    hair(f,fur,style='long')
    for k in both: bow(f,k*.472,.955,-.07,choc,1.21)
    jewel(f,(.313,1.363,.452),.167,8)
    orb(f,(.313,1.363,.477),(.077,.077,.044),gold,'satin',462)


def code(f,x,y,z,w,c=snow):
    for k in both:
        f.wire([(x+k*w*.45,y+w*.36,z),(x+k*w*.84,y,z),(x+k*w*.45,y-w*.36,z)],
               w*.073,c,'glow',sides=7,raw=True)
    line(f,[(x-w*.151,y-w*.473,z),(x+w*.151,y+w*.473,z)],w*.071,c,'glow',n=3)


def cape(f,c,lining,rim,length=.353,width=.387):
    # Rolled lining follows an open arc, with clearance for walking feet.
    a=np.linspace(.77,2*pi-.77,33)
    def arc(t):
        r=.186+(width-.186)*t
        return np.stack([r*np.sin(a),.699-(.699-length)*t+.041*t*np.cos(a*3),
                         r*.73*np.cos(a)-.037-.037*t],1)
    shoulder,hem=arc(0),arc(1)
    normals=np.cross(hem-shoulder,np.gradient(hem,axis=0))
    normals/=np.linalg.norm(normals,axis=1)[:,None]
    pts,ns=np.vstack([shoulder,hem]),np.vstack([normals,normals])
    triangles=[face for j in range(32) for face in [(j,j+1,j+33),(j+1,j+34,j+33)]]
    for side,col in [(1,c),(-1,lining)]:
        f.add(pts+ns*.008*side,ns*side,triangles,col,'cloth')
    f.wire(arc(1),.017,rim,raw=True)
    for j in (0,-1): line(f,[arc(0)[j],arc(1)[j]],.014,rim,n=4)


def codex(f):
    pearl,ice='e1e2f3','7ae5f8'
    uniform(f,steel,pearl,steel,pearl,skirt=(snow,steel,.32,.292))
    cape(f,pearl,'929ecb',ice,.203,.447)
    for k in both:
        box(f,(k*.081,.53,.152),(.102,.072,.042),snow,.028,z=k*26)
        box(f,(k*.096,.393,.162),(.107,.053,.036),steel,.021,z=k*22)
        sleeve(f,k,(k*.301,.503,.092),(k*.426,.585,.217),steel,snow,pearl)
        orb(f,(k*.213,.633,.039),(.128,.079,.138),pearl,silk,438,z=-k*22)
    f.use('Hull')
    jewel(f,(0,.628,.218),.073,4,cyan,'glow')
    f.bone('Tail',(.114,.316,-.184))
    lock(f,[(.104,.307,-.168),(.376,.162,-.133),(.621,.139,.071),
            (.732,.201,.104),(.749,.323,.157)],[.086,.091,.061,.038,.015],pearl,1,n=24)
    f.clay(plate([(-.065,-.035),(-.036,.077),(.048,.007),(.012,.009),(-.013,-.049)],
                 (.749,.349,.158),.046,.009),snow,'satin',tris=301)
    expression(f,'5080cf')
    hair(f,fade((.24,'b2aad3'),(.71,'d1cbe5'),(1.574,'fffafa')),snow,'long')
    for k in both:
        lock(f,[(k*.261,1.451,.089),(k*.354,1.581,.081),(k*.248,1.717,.074),(k*.275,1.797,.056)],
             [.084,.072,.045,0],snow,1,n=20)
        f.clay(leaf((k*.421,.971,.065),(k*.689,1.093,.055),.076,.04),pearl,'satin',tris=440)
        y=.906+k*.132
        f.lathe([(0,0),(.144,0),(.155,.014),(.149,.038),(.13,.046),(0,.046)],
                (.576*k,y,.21),(0,0,1),[ice,ice,ice,cyan,'14b8cc'],'satin',seg=24,squash=(1,.64))
        code(f,.576*k,y,.259,.107)


def headset(f,band,light):
    line(f,[(-.526,1.007,0),(-.467,1.363,0),(-.265,1.59,0),(0,1.649,0),
            (.265,1.59,0),(.467,1.363,0),(.526,1.007,0)],.039,band,n=34)
    for k in both:
        f.lathe([(0,0),(.151,.012),(.163,.081),(.149,.115),(.12,.142),(.092,.151),
                 (.077,.162),(.043,.171),(0,.171)],(k*.43,1.061,.068),(k,0,.35),
                [coal,coal,band,band,navy,light,blue,light],'satin',seg=24)


def gemini(f):
    yellow,pink,aqua='ffcb2a','ff56ac','28caff'
    uniform(f,coal,navy,snow,navy,skirt=(snow,navy,.272,.291))
    for k,col in zip(both,[aqua,pink]):
        box(f,(k*.113,.16,.082),(.08,.04,.038),col,.028)
        box(f,(k*.088,.461,.104),(.106,.097,.082),yellow if k<0 else '965de0',.046,'cloth',363)
        line(f,[(k*.088,.672,.139),(k*.067,.54,.207)],.012,yellow,n=5)
    sleeve(f,1,(.293,.486,.037),(.325,.355,.092),pink,navy,coal,.114)
    sleeve(f,-1,(-.314,.508,.139),(-.367,.693,.313),aqua,coal,skin,.117)
    for k in both: line(f,[(-.367,.707,.317),(-.367+k*.049,.816,.336)],.024,skin,n=5)
    expression(f,('1b8ced','ac38de'))
    hair(f,fade((.712,'f486cc'),(.889,'6476e8'),(1.197,'865cd8'),(1.63,'bb83ff')),
         fade((.769,'ed82cb'),(1.034,'76aaff'),(1.51,'9654ee')))
    headset(f,navy,aqua)
    for k in both:
        poly=[(-.168,-.052),(.121,-.156),(.141,.157),(.039,.134)]
        for j,(s,c) in enumerate([(1.16,'9050df'),(1,navy),(.69,aqua),(.44,navy)]):
            f.clay(plate([(k*x*s,y*s) for x,y in poly],(k*.329,1.546,.089+.031*j),
                         .065,.016),c,'glow' if c==aqua else 'satin',tris=342)
    for i,c in enumerate([yellow,pink]):
        box(f,(-.343,1.139+.071*i,.342),(.066,.015,.014),c,.012,z=-19)
    pts=[(.235,1.267,.428),(.312,1.224,.429),(.402,1.257,.43),(.439,1.357,.428)]
    line(f,pts,[.01,.047,.049,.009],yellow,'glow',18)
    line(f,[(x,y,z+.042) for x,y,z in pts],.008,milk,'glow',15)


def deepseek(f):
    marine,whale='35477d','478ff2'
    uniform(f,marine,marine,coal,skirt=(marine,snow,.232,.414))
    # Ruffled bib and lace trim.
    orb(f,(0,.425,.143),(.247,.179,.107),snow,'cloth',620)
    for a in np.linspace(-1.36,1.36,11):
        orb(f,(.252*np.sin(a),.38-.098*np.cos(a),.227*np.cos(a)),(.054,.041,.039),snow,t=148)
    f.bone('Tail',(.14,.408,-.135))
    lock(f,[(.148,.398,-.137),(.411,.355,-.194),(.552,.411,-.159),(.61,.576,-.097)],
         [.087,.082,.062,.042],whale,1,n=19)
    for k in both:
        lock(f,[(.604,.56,-.093),(.609+k*.078,.627,-.097),(.606+k*.176,.67-k*.034,-.106)],
             [.033,.066,.054,0],whale,n=15)
        sleeve(f,k,(k*.285,.487,.112),(k*.182,.523,.316),marine,snow)
    f.use('Hull')
    f.lathe([(0,0),(.094,0),(.124,.035),(.177,.095),(.198,.173),(.191,.187),(0,.187)],
            (0,.437,.286),color=milk,coat='satin',seg=30)
    for j in range(18):
        a=2.4*j
        r=.038*math.sqrt(j)
        orb(f,(r*math.cos(a),.671-.05*j/18,.286+r*math.sin(a)),(.042,.033,.038),snow,t=112)
    orb(f,(-.012,.542,.471),(.058,.031,.012),whale,t=214)
    line(f,[(.016,.532,.48),(.061,.541,.475),(.076,.566,.47)],.009,whale)
    f.bead((-.038,.553,.486),.006,snow)
    expression(f,whale,smile=True)
    hair(f,fade((.736,'6298ec'),(.97,'91beff'),(1.63,'acd8ff')))
    for k in both:
        lock(f,[(k*.391,1.127,.087),(k*.562,1.038,.108),(k*.739,1.119,.103)],
             [.074,.096,0],whale,.58,n=15)
        bow(f,k*.441,1.278,.08,navy,.88)
    for a in np.linspace(-1.13,1.13,11):
        orb(f,(.469*math.sin(a),1.184+.452*math.cos(a),.089),(.092,.109,.096),snow,t=245,z=-a*180/pi)
    line(f,[(.458*math.sin(a),1.14+.458*math.cos(a),.212) for a in np.linspace(-1.2,1.2,11)],.019,marine,n=25)
    line(f,[(0,1.661,.074),(-.03,1.78,.049),(-.123,1.77,.057)],[.009,.033,.044,.009],whale,n=16)


def moon(f,p,r,c=gold):
    x,y,z=p
    disk=egg(p,(r,r,.28*r))
    cut=egg((x-.38*r,y+.28*r,z),(.84*r,.84*r,r))
    f.clay(disk.cut(cut,.03*r),c,'satin',tris=460 if r>.05 else 180,h=min(.005,.12*r))


def kimi(f):
    indigo=fade((.26,'3b397b'),(.73,'192461'),(1.46,'384498'),(1.63,'6572c7'))
    uniform(f,navy,coal,coal,skirt=(navy,snow,.267,.307))
    for k in both:
        line(f,[(0,.54,.163),(k*.087,.6,.144),(k*.142,.699,.08)],.013,milk)
    for j in range(-2,3):
        p=(j*.074,.41,.189-.011*j*j)
        if j: moon(f,p,.031,gold if abs(j)==1 else steel)
        else: f.bead(p,.032,gold)
    sleeve(f,1,(.245,.449,.046),(.253,.336,.15),navy,navy)
    sleeve(f,-1,(-.273,.498,.064),(-.459,.615,.297),navy,navy)
    # An open folio lifted by the spine, fanned edges and a floating mote.
    for k in both:
        for i,c in enumerate(['725897',gold,milk,'fff5bf']):
            box(f,(-.487+k*.127,.748+i*.029,.366),(.146,.021,.114),c,.013,
                'glow' if i==3 else 'satin',184,x=20,z=k*(19+i*3))
    jewel(f,(-.588,1.011,.342),.063,4,'ffcf5f','glow')
    expression(f,'5d60c7','o')
    hair(f,indigo,style='long')
    moon(f,(.343,1.354,.389),.126)
    jewel(f,(.194,1.379,.456),.048,5)
    line(f,[(.392,1.27,.39),(.419,1.145,.366)],.006,gold,n=4)
    jewel(f,(.419,1.13,.366),.052,5)


def orbit(f,at,axis,r,w,paint):
    section=[(r+w*np.cos(t),w*np.sin(t)) for t in np.linspace(0,2*pi,9)]
    f.lathe(section,at,axis,paint,['satin','glow']*4,seg=44)


def grok(f):
    blonde=fade((.251,'e69f55'),(.739,'ffd391'),(1.23,'ffdfae'),(1.61,'ffefcf'))
    orange,red,onyx='ff851a','b63139','19182b'
    uniform(f,onyx,coal,onyx,coal,skirt=(coal,onyx,.294,.357))
    cape(f,onyx,red,red,.239,.436)
    for k in both:
        box(f,(k*.115,.141,.088),(.041,.026,.011),gold,.008)
        box(f,(k*.115,.141,.098),(.03,.017,.007),onyx,.005,t=72)
        box(f,(k*.121,.444,.154),(.082,.032,.028),onyx,.012,y=k*22)
        box(f,(k*.083,.625,.143),(.052,.066,.024),'403449',.013,z=k*38)
    box(f,(0,.444,.19),(.048,.037,.015),gold)
    box(f,(0,.444,.205),(.034,.022,.008),coal,.006,t=98)
    jewel(f,(0,.61,.17),.062)
    sleeve(f,-1,(-.296,.498,.09),(-.193,.656,.209),coal,onyx,skin)
    sleeve(f,1,(.276,.458,.021),(.324,.303,.092),coal,onyx,onyx)
    expression(f,'d24e24','smirk')
    hair(f,blonde)
    for k in both:
        for j in range(2):
            lock(f,[(k*.354,1.351,-.094),(k*.497,1.461,-.141+j*.102),
                    (k*(.574+j*.065),1.147,-.217+j*.2),(k*(.491+j*.081),.895,-.129+j*.174),
                    (k*(.615+j*.048),.63,-.144+j*.176),(k*(.511+j*.059),.412,-.119+j*.176),
                    (k*.547,.312+j*.062,.12),(k*.635,.328+j*.045,.155)], [0,.104,.123,.108,.105,.071,.042,0],blonde,n=32)
        bow(f,k*.474,1.327,.126,onyx,1.16)
        f.bead((k*.479,1.339,.184),.023,gold)
    orbit(f,(-.079,1.626,.011),(-.374,1,.08),.393,.019,orange)
    jewel(f,(-.128,1.664,.385),.127,4,orange,'glow')
    jewel(f,(-.128,1.664,.413),.063,4,milk,'glow')


def anti(f):
    spectrum=fade((-.44,'39caff'),(-.17,'74faff'),(.148,'8b77ff'),(.46,'df69ff'),axis=0)
    uniform(f,snow,steel,snow,steel,skirt=(snow,steel,.324,.265))
    cape(f,'e1dcff','b6b3e9',cyan,.263,.472)
    for k in both:
        box(f,(k*.137,.48,.126),(.062,.048,.039),steel,.02)
        sleeve(f,k,(k*.308,.506,.085),(k*.51,.617,.162),snow,'c6c6e3',snow,.102)
        for j in both:
            line(f,[(k*.518,.618,.167),(k*.61,.627+j*.042,.164)],.024,snow,n=4)
    f.use('Hull')
    f.lathe([(0,0),(.082,0),(.081,.031),(.066,.047),(.053,.053),(.047,.064),(0,.082)],
            (0,.578,.123),(0,0,1),[navy,steel,steel,cyan,blue,'5471df'],'satin',seg=24)
    f.bead((-.018,.598,.203),.012,snow,'glow')
    orbit(f,(0,.145,0),(-.166,1,-.026),.446,.022,spectrum)
    expression(f,'8a48c0')
    hair(f,fade((.696,'647ed5'),(1.013,'79ccef'),(1.339,'9e8bf2'),(1.628,'c784ff')),
         fade((.861,'998ef4'),(1.172,'62eaff'),(1.565,'bf83f3')))
    orbit(f,(0,1.618,0),(-.129,1,.078),.464,.016,spectrum)
    jewel(f,(.024,1.619,.456),.152,4,gold,'glow')
    jewel(f,(.024,1.619,.495),.079,4,milk,'glow')


def qwen(f):
    azure,periwinkle='3967c2','929ae6'
    uniform(f,snow,periwinkle,azure,skirt=(azure,milk,.116,.405))
    # Brocade apron, cloud scrolls, crossover collar and frog closures.
    f.clay(plate([(-.13,.151),(.13,.151),(.219,-.164),(-.219,-.164)],
                 (0,.272,.241),.04,.012,front=(0,.391,1),bow=.82),periwinkle,'cloth',tris=558)
    for x,y,z in [(-.079,.217,.274),(.049,.297,.242)]:
        line(f,[(x-.073,y,z),(x-.021,y,z),(x,y+.037,z),(x+.049,y+.031,z),
                (x+.063,y+.01,z),(x+.036,y+.001,z),(x+.023,y+.014,z)],.016,snow,n=16)
    for k in both:
        line(f,[(0,.62,.153),(k*.084,.668,.114),(k*.108,.699,.065)],.017,azure)
        line(f,[(0,.586,.161),(k*.068,.619,.166),(k*.083,.594,.161),(0,.574,.161)],.009,gold)
        sleeve(f,k,(k*.259,.49,.091),(k*.055,.414,.261),snow,periwinkle,skin,.11)
        f.lathe([(.097,0),(.119,.071),(.139,.125),(.139,.142),(.095,.141)],
                (k*.22,.479,.12),(-k*.76,-.4,.83),[snow,snow,azure,milk],'cloth',seg=22)
    expression(f,'4476d9','smile')
    hair(f,fade((.255,'6551a8'),(.865,'33377d'),(1.52,'5264c3')), '656bce','long')
    for k in both:
        line(f,[(k*.396,1.019,.225),(k*.402,.791,.208)],.007,gold,n=4)
        orb(f,(k*.402,.78,.208),(.031,.052,.031),milk,'satin',168)
    x,y=.358,1.392
    for j in range(4):
        a=j*pi/2+.37
        for poly,c in [([(0,0),(.119,.129),(.113,.189),(.016,.172),(-.044,.08)],snow),
                       ([(0,.016),(.113,.137),(.016,.162)],azure)]:
            f.clay(plate([(u*math.cos(a)-v*math.sin(a),u*math.sin(a)+v*math.cos(a)) for u,v in poly],
                         (x,y,.452 if c==snow else .472),.043,.008),c,'satin',tris=280)
    f.bead((x,y,.492),.042,gold)
    line(f,[(.481,1.345,.451),(.532,1.104,.304)],.007,gold,n=4)
    for h in [1.175,1.114]: orb(f,(.531,h,.306),.029,gold,'satin',124)
    line(f,[(.533,1.092,.309),(.546,.937,.308)],[.021,.045],periwinkle,'cloth',6)


def mechanic(f):
    graphite=fade((.784,'423745'),(1.134,'635969'),(1.6,'9d919e'))
    lime='c9fa32'
    uniform(f,milk,coal,coal,coal)
    for k in both:
        box(f,(k*.111,.329,0),(.127,.107,.163),coal,.047,'cloth',397)
        box(f,(k*.137,.611,.119),(.032,.136,.023),coal,.017,z=-k*13)
        box(f,(k*.116,.574,.152),(.036,.029,.017),gold,.012)
        box(f,(k*.116,.573,.167),(.022,.016,.008),coal,.006,t=78)
        box(f,(k*.113,.16,.074),(.065,.023,.018),lime)
    box(f,(0,.493,.132),(.144,.084,.036),coal,.022,'cloth',256)
    box(f,(0,.406,.168),(.219,.047,.036),'454050',.02)
    box(f,(0,.404,.209),(.054,.036,.012),steel)
    box(f,(.205,.358,.223),(.127,.116,.045),coal,.024,z=12)
    for i,c in enumerate(['ffbb1b','cb56ff','19daff','ff7947']):
        box(f,(.167+.093*(i%2)-.019*(i//2),.306+.021*(i%2)+.09*(i//2),.272),
            (.044,.043,.032),c,.016,z=12)
    # A silver spanner hangs from the opposite hip.
    box(f,(-.283,.314,.184),(.029,.158,.026),steel,.016,z=-19)
    f.clay(hoop((-.23,.457,.184),.055,.021,(0,0,1)),steel,'satin',tris=340)
    f.clay(plate([(-.049,.073),(.049,.073),(.083,.008),(.06,-.081),(.04,-.08),
                  (.033,-.014),(0,.009),(-.032,-.014),(-.041,-.08),(-.068,-.074),(-.081,.01)],
                 (-.34,.158,.184),.056,.011,up=(.32,1,0)),steel,'satin',tris=438)
    sleeve(f,-1,(-.324,.485,.114),(-.401,.653,.237),milk,coal,coal,.09)
    sleeve(f,1,(.292,.467,.071),(.382,.328,.102),milk,coal,coal,.085)
    expression(f,'77a62e')
    hair(f,graphite)
    box(f,(.349,1.174,.354),(.073,.022,.017),lime,.014,z=25)
    line(f,[(-.475,1.172,-.082),(-.456,1.302,.17),(-.252,1.43,.37),
            (.252,1.43,.37),(.456,1.302,.17),(.475,1.172,-.082)],.035,coal,n=24)
    for k in both:
        box(f,(k*.166,1.439,.409),(.175,.101,.057),steel,.052,'satin',469,y=k*12,z=k*6)
        box(f,(k*.163,1.441,.456),(.158,.081,.037),'183d2b',.034,'glass',343,y=k*12,z=k*6)
        code(f,k*.163,1.438,.534,.1,lime)


def glm(f):
    # Sharp centre part, cool platinum on the viewer's left and graphite on the right.
    platinum='eeeaff'
    uniform(f,coal,coal,snow,coal)
    for k in both:
        box(f,(k*.104,.341,.007),(.119,.086,.133),coal,.032,'cloth',211)
        box(f,(k*.113,.139,.09),(.058,.028,.014),steel)
        box(f,(k*.113,.139,.105),(.039,.018,.007),blue,.006)
        c=snow if k<0 else '34344c'
        box(f,(k*.18,.497,.029),(.11,.21,.153),c,.056,'cloth',467,z=k*15)
        line(f,[(k*.063,.694,.148),(k*.077,.539,.188),(k*.117,.289,.174)],.012,blue,n=10)
        box(f,(k*.195,.322,.159),(.053,.023,.015),blue,.009,z=k*15)
        box(f,(k*.15,.574,.166),(.049,.025,.021),navy)
        box(f,(k*.15,.574,.184),(.022,.012,.006),cyan,.005,'glow',96)
    box(f,(0,.414,.153),(.104,.028,.018),steel)
    box(f,(0,.414,.177),(.036,.022,.008),blue,.007)
    sleeve(f,-1,(-.34,.501,.048),(-.254,.422,.168),coal,navy,coal,.108)
    sleeve(f,1,(.351,.524,.073),(.196,.584,.253),snow,coal,skin,.106)
    box(f,(.408,.765,.348),(.172,.104,.018),cyan,.015,'glow',315)
    box(f,(.408,.765,.369),(.159,.092,.014),fade((.659,'387bff'),(.876,'0baee8')),.012,'satin',264)
    code(f,.408,.765,.388,.137)
    expression(f,'506cda')
    hair(f,platinum,'37334f')
    headset(f,snow,cyan)
    for k in both:
        path=[(k*.326,1.397,.095),(k*.427,1.512,.117),(k*.428,1.634,.117),(k*.367,1.727,.13)]
        lock(f,path,[.097,.079,.048,0],blue,1,n=20,seg=14)
        line(f,[(k*.336,1.439,.176),(k*.42,1.535,.193),(k*.418,1.64,.163),(k*.373,1.715,.142)],
             [.019,.018,.012,.002],cyan,'glow',17)


lead = mechanic if key=='open' else globals()[key]
