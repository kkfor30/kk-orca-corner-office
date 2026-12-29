# Way B: sculpt a new pair

You write one Python recipe: `from figurekit import *`, then `CAST` (names, colors and the skill, in the words of `docs/figure-format.md`), `lead(f)` and `helper(f)`. Blender runs it in the background and the script packs it.

| 用途 | `examples/` 中的脚本 |
| --- | --- |
| 起步 | `paired.py` 是 `helper init` 的配对模板，`starter.py` 用现成部件演示完整塑形 |
| 进阶 | `drizzle.py` 看象鼻与雨披，`dawdle.py` 看旋壳和信封，`nightwatch.py` 看旋转体贴脸，`ali.py` 看卷尾与挎包，`loose_mushroom.py` 供导入路线生成无骨架样品 |

**Run `figure.mjs kit` once before you write.** It prints every call below with all its settings and defaults; `kit eyes` prints one. The tables here say what the calls are for.

`build my-bot.py --part lead` or `--part helper` rebuilds one of the two while you work. For a lead borrowing an existing helper, supply `CAST["helperId"]` instead of `helper`, set `needs` to the provider pack name (defaults to `wild`), and build with `--part lead`. A picture as the brief: read off the outline, three colors and the token, then build those. Copying every detail makes it muddy at office size.

## The space

`x` runs to the figure's **left**, `y` up, `z` to the **front**, the floor is `y = 0`. Any size works, the office scales to `height`; the ready-made parts fit each other at these numbers:

| | lead | |
| --- | --- | --- |
| Soles | 0 | feet to z .18 |
| Belly | .36 | about .27 wide and .23 deep, each side |
| Shoulders, neck | .575, .68 | |
| Eyes | .93, at x ±.15 | they look best low and well apart |
| Head | .62 to 1.27 | about .38 wide each side: nearly half of the figure |

Keep the lead within ±.8 sideways and the lower back (y .5 to 1.2) free of anything behind z -.42, where the chair stands. A thick back or a big tail sits on `seat='lily'` or `'ring'`. Helpers are one compact body, .8 to 1.1 tall.

## Ready-made parts

Colors are hex without `#`. A single hex gets its own soft light and deeper underside. `wide`, `tall`, `deep` and `size` multiply the default (1 is normal); `at` and `r` are real distances.

| Call | What it takes |
| --- | --- |
| `f.body(color, wide, tall, deep, belly=)` | the trunk, joint Hull |
| `f.head(color, wide, tall, deep, jowl=.5, zones=)` | joint Face; `jowl` 0 is a ball, 1 has full cheeks |
| `f.blob(color, r=(x, y, z))` | a helper that is one lump, head and body together |
| `f.legs(color, foot=, sole=, size=, long=)` · `f.arms(color, paw=, at=, reach=, thick=)` | both sides with their joints |
| `f.ears(kind, color, inner=, size=, tilt=)` | `round` `point` `long` `droop` `fan` |
| `f.tail(kind, color, tip=, size=)` | `stub` `long` `brush` `curl` |
| `f.eyes(at=(x, y), size=, kind=, iris=, light=, lid=, droop=, skin=, look=, lash=)` | `button` `iris` `bean` `glow`. They blink by themselves. `lid=.15, droop=1` is sleepy, `droop=-1` stern |
| `f.nose(color, kind=)` · `f.mouth(kind, at=, size=)` · `f.cheeks(color, at=)` · `f.brows(color, tilt=)` | noses `button` `triangle`; mouths `smile` `cat` `open` `o` `flat` `smirk`; `tilt` above 0 lifts the outer end (firm), below 0 drops it (gentle) |
| `f.spots(on, [(x, y, radius), …], color)` | dots on a surface |
| `f.wear(item, color, accent, size=, shift=)` | everything in the list in `dress.md`; after head and eyes. Pins take `at=(x, y)` or `on='body'` |

Face parts sit on `f.shape['head']`. When you make the head yourself, set `f.shape['head'] = f.clay(…)` (and `['body']`) first, then `at` for eyes and mouth to match.

## Your own shapes

A shape is a soft solid. Combine shapes, then `f.clay(shape, paint, coat, zones=[(area, paint), …])` turns it into a surface on the joint you are on.

- **Solids**: `egg(at, r)` · `block(at, half, round)` · `limb(points, radii, thick=, flat_to=)` for anything long · `hoop(at, R, r, axis)` · `cone(at, r0, r1, height)` upright, `at` is the middle of its floor · `leaf(root, tip, width, thick, front)` · `plate(outline(star(r)) or outline(heart(r)) or outline([(x, y), …]), at, thick, round, front)`
- **Combine**: `join(blend, a, b, …)` melts together (.02 crisp, .10 like dough) · `a.cut(b, blend)` · `a.meet(b)` · `.above(y)` `.below(y)` · `.move(x, y, z)` `.turn(rot(x, y, z))` in degrees · `.flip()` for the other side · `egg` and `block` also take a turn as the last value: `rot(…)`, or `facing(direction)` to lay them against a surface
- **Cloth**: `wrap(body, region, thick)` lays a layer of even thickness over a body: capes, straps, bands
- **Surface**: `.seam(plane(at, normal), depth, width)` presses a groove · `.bump(lambda p: height)` · `.ruffle(depth, scale)`
- **Paint**: a hex · `fade((height, hex), …)` · `dusted(color, second, lambda p: 0..1)`. `zones` paint whatever lies inside another shape with a clean edge
- **Coat**: `fur` `cloth` `clay` look soft; `skin` `satin` `rubber` `wood` smooth; `gloss` `glass` `metal` shine; `visor` gives a clear shell (use a separate surface, `shade=False`); `glow` lights up
- **Exact things**: `f.lathe([(radius, height), …], at, axis, colors)` for anything turned on a wheel (cans, buttons, bells) · `f.bead(at, r, color, axis=)` · `f.wire(points, r, color)` · `f.ribbon(points, width, color)` for film, flags, straps · `f.line(on, points, r, color, side=)` and `f.pad(on, at, w, h, color, side=)` lie on a surface · `land(shape, [point], direction)` finds the surface

Points are `numpy` arrays `p` with columns x, y, z; `np`, `pi`, `unit`, `step`, `mix` are there: `unit(v)` has length 1, `step(a, b, x)` goes softly from 0 to 1 between a and b. For a shape of your own, `Field(lambda p: distance, low corner, high corner)`, negative inside. `f.clay` picks its own triangle count. When a pair is over budget (30,000 and 15,000), the run lists the largest pieces: prefer `lathe` for round machine parts, or pass `tris=` to a piece. `tag='shell'` is only the name it gets in that list.

## Eyes on a turned shape

`f.lathe` draws a mesh. For eyes and a mouth, give `on=` a distance field made from the same profile. A guessed cone can swallow the mouth. For a bell centred at the origin with a vertical axis, use just the outside wall in increasing height order, excluding the base and rim. See `examples/nightwatch.py` for the full bell.

```python
profile = [(0, .2), (.36, .2), (.32, .33), (.30, .42), (.286, .535), (.22, .67), (0, .75)]
f.lathe(profile, (0, 0, 0), color='ffab16', seg=48)
radii, heights = np.array(profile[1:]).T
face = Field(lambda p: np.hypot(p[:, 0], p[:, 2]) - np.interp(p[:, 1], heights, radii),
             (-.36, .2, -.36), (.36, .75, .36))
f.eyes(on=face, at=(.115, .474), size=.063)
f.mouth('o', on=face, at=(0, .408), size=.092)
```

## Joints

`f.bone(name, pivot, parent='Hull')` makes a joint and works on it; `f.use(name)` goes back to one. `for k in f.sides('Paw', (x, y, z)):` makes left (`k = 1`) and right (`k = -1`) and works on each. The office moves joints by their names:

- Everyone: `Hull` in the middle of the body, `Face` at the neck, `PawL` `PawR` at the shoulders, `FootL` `FootR` at the hips. Missing paws are added so that an armless figure still works.
- `Tail` sways, `Crest` (feelers, a sprout, a hair lock), `Pennant` flutters, `Bulb` nods. Put anything that should live on one of them.
- `emitter='Spout'` in `CAST['lead']`: the helper leaves from the joint of that name instead of the right hand. `Thread` on a helper catches the line of the `thread` motion.
- The pivot is where it turns. A joint on the head has `parent='Face'`.

Helpers use `rig` `helper` and `gait` `bounce` unless `CAST` says otherwise. Other gaits, their joints, the motions, desks and seats: `docs/figure-format.md`.

## When a picture shows a problem

看过 `-around.png` 和 `-small.png` 后，放大包内 `portraits/*.webp`，检查 `lathe` 采样折角，以及腰带或装饰件是否遮挡五官。
用 `land(shape, [point], direction)` 定位 `f.bead` 等贴面小件，或沿外法线留出部分半径，防止小件埋进表面。

| You see | Do |
| --- | --- |
| Reads as mush when small | Fewer, bigger things. Make the token a third larger and its color stronger |
| Sweet but like the others | Change the outline: ears, headgear, back, or the ratio of head to body |
| Blank or angry face | Eyes lower, larger, further apart; brows with a smaller `tilt`; a little `lid` with `droop=1` |
| Something hides behind the head | At office size the figure is seen a little from its left. Move it to `x` > 0 and forward |
| Holes or ragged edges | The piece is thinner than .012, or two surfaces lie in the same place. Thicken it or let it sink in by .02 |
| A part stays still or tears off | It was made while another joint was in use. Call `f.use(…)` before it |
| Feet float under a helper | A foot is only its shoe. Add a short `limb` from the body down into it |
| Pale colors | The office light bleaches. Pick them one step deeper than you want to see them |
