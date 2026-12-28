"""Makes wardrobe/*.gltf, the ready-made things to wear that need no Blender later. Only for people who add an item to figurekit/wear.py.
Run it through: node figure.mjs wardrobe"""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from figurekit import *
from figurekit.wear import ITEMS, build

out = Path(sys.argv[-1]); info = {}
GREY, SAME, OTHER = 'b0b0b0', 'b0b0b1', '404040'
for name, (_, anchor, main, accent, grip) in ITEMS.items():
    g, _, _ = build(name, GREY, SAME); c = np.concatenate(g.c)
    m = np.abs(np.concatenate(build(name, OTHER, SAME)[0].c) - c).max(1) > .01; a = np.abs(np.concatenate(build(name, GREY, OTHER)[0].c) - c).max(1) > .01
    g.write(out / name, drop=False, slot=np.where(m, 1, np.where(a, 2, 0)))        # slot 1 takes the main colour, 2 the accent, 0 keeps its own
    info[name] = dict(anchor=anchor, main='#' + main, accent='#' + accent, grip=grip)
json.dump(info, open(out / 'wardrobe.json', 'w'), indent=1); print('[office] done', flush=True)
