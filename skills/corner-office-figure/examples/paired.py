"""Standalone recipe. Edit the IDs, palette, silhouette and partner's job."""
from figurekit import *

CAST = dict(
    lead=dict(id='my-signal-keeper', name=dict(zh='信号管理员', en='Signal keeper'),
              rig='animal', gait='walk', height=2.05, color='#38817c'),
    helper=dict(id='my-signal-seed', name=dict(zh='信号种子', en='Signal seed'),
                rig='helper', gait='bounce', height=.85, color='#e49b40'),
    skill=dict(motion='drum', name=dict(zh='发送信号', en='Send a signal'),
               steps=dict(zh=['准备', '弹出去', '发出信号', '弹回来', '收好'],
                          en=['Ready', 'Bounce out', 'Signal', 'Bounce back', 'Rest'])),
    desk='books', seat='lily',
)


def lead(f):
    f.body('38817c', belly='fff1ca')
    f.legs('38817c', foot='fff1ca')
    f.arms('38817c', paw='fff1ca')
    f.head('38817c')
    f.ears('point', '38817c', inner='f7bd58')
    f.eyes()
    f.nose('153749')


def helper(f):
    f.bone('Hull', (0, .30, 0))
    seed = egg((0, .33, 0), (.28, .33, .24)).above(0, .01)
    f.shape['head'] = seed
    f.clay(seed, 'e49b40', tag='seed')
    f.eyes(on=seed, at=(.11, .41), size=.055)
    for side in f.sides('Paw', (.21, .32, 0)):
        f.clay(egg((side * .28, .30, 0), (.095, .07, .08)), 'fff1ca', tag='fin')
    f.bone('Crest', (0, .6, 0))
    f.clay(egg((0, .69, 0), (.06, .12, .06)), '38817c', tag='signal')
