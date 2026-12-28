"""blender -b --factory-startup -P build.py -- <recipe.py> <out folder> [lead|helper]
Runs a recipe (CAST, lead(f), helper(f)) and writes raw figures for figure.mjs to pack."""
import importlib.util, json, sys, time, traceback
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
import bpy, numpy as np
from figurekit import Figure
recipe, out, *only = sys.argv[sys.argv.index('--') + 1:]
try:
    bpy.ops.wm.read_factory_settings(use_empty=True); np.seterr(all='ignore'); spec = importlib.util.spec_from_file_location('recipe', recipe); r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
    for kind in ('lead', 'helper'):
        make = getattr(r, kind, None)
        if not make or only and kind not in only: continue
        t = time.time(); f = Figure(kind, getattr(r, 'DETAIL', 1.)); make(f); print(f'[office] {kind} sculpted in {time.time() - t:.1f}s', flush=True); f.write(Path(out) / kind)
    json.dump(getattr(r, 'CAST', {}), open(Path(out) / 'cast.json', 'w', encoding='utf8'), ensure_ascii=False)
    print('[office] done', flush=True)
except Exception:
    traceback.print_exc(); print('[office] FAILED', flush=True); sys.exit(3)
