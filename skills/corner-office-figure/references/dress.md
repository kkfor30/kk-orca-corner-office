# Way A: dress an office animal

No Blender. You write one JSON file; the script repaints the animal under its own soft shadows, reshapes it and fits the clothes.

## 1. Choose the animal and see its parts

Run `node skills/corner-office-figure/scripts/figure.mjs bases` to list every lead and helper ID. Look in its pack's `portraits/` folder to pick an outline. Then:

```
node skills/corner-office-figure/scripts/figure.mjs parts wild-breeze
```

It prints and photographs every part: **letters** are colors that run over several parts, **numbers** are single parts, **joints** (Ear, Tail, Paw, Face…) are what moves. All three can be used as keys below. The helper has parts too: run it again with the helper's id.

## 2. Write the look

`examples/dusk.json` is a full one. Everything except `base` and `id` is optional.

```json
{
  "base": "wild-breeze",
  "id": "look-dusk",
  "name": {"zh": "晚安", "en": "Dusk"},
  "paint": {"A": "#8d95c9", "11": "#e8755f", "eyes": "#f0c95a"},
  "hide": ["6"],
  "shape": {"Ear": [1.1, 0.5, 1.1], "Tail": 0.8},
  "pattern": [{"kind": "mask", "color": "#f1ecff", "on": "1"}],
  "wear": [{"item": "scarf", "color": "#f2b84b", "accent": "#fff6e0"}],
  "helper": {"id": "look-nap", "name": {"zh": "打盹云", "en": "Nap"}, "paint": {"A": "#a9b0de"}},
  "skill": {"name": {"zh": "放一朵睡前云", "en": "Bedtime cloud"}}
}
```

- `paint`: a number overrules its letter. `eyes` tints the light in the eyes.
- `hide`: takes parts off. The body underneath is complete.
- `shape`: 0.4 to 2 per joint, one number or `[wide, tall, deep]`. **This is what makes it a new figure** instead of a recolor: change the ears, the tail or the head in every look.
- `pattern`, each `on` one or more keys:

| kind | looks like | knobs |
| --- | --- | --- |
| `spots` | round dots | `size` 0.055, `count` 16, `seed` |
| `stripes` | tiger stripes from the back, thinning to the front | `count` 5, `size` 0.42, `front` |
| `rings` | bands all the way round, for tails and arms | `count` 4, `size` 0.45 |
| `socks` / `cap` | the lower / upper share in another color | `size` 0.4 / 0.3 |
| `mask` / `patch` | around both eyes / one eye (`side`) | `size` 2 |

- `wear`: fits itself. `size` scales it, `shift` `[x, y, z]` nudges it, `x` runs to the figure's left.

| goes on | items |
| --- | --- |
| head | `beret` `straw` `beanie` `party` `crown` `cap` `phones` (a hat it already had comes off) |
| neck | `scarf` `bell` `bowtie` (an old scarf comes off) |
| eyes | `glasses` `shades` |
| pinned at `"at": [x, y]`, on the chest with `"on": "body"` | `flower` `bow` `badge` |

- `helper` takes most of the same keys as the lead. It starts from the base figure's helper, including a borrowed one, unless you set `helper.base`. Give it a new `helper.id`.
- `helperId` borrows an existing helper unchanged. Omit both options to keep the original partner. A standalone general role uses `call-beat` and its drum motion by default. The output pack records the actual source pack in `needs`.
- `skill`, `desk`, `seat` and `height` inherit from the source. `stage` defaults to a palette made from the new color.

One hat, one thing at the neck and one pattern is plenty. Animals whose eyes sit on top of the head, such as the frog, look better without a hat.

## 3. 共享前核对包级元数据

首次生成的 `cast.json` 顶层 `name` 默认取包 ID，`author` 默认是 `Me`，`license` 默认是 `UNLICENSED`。换装自动填入 `credit`，记录来源形象、原作者与来源许可。

```json
{
  "name": {"zh": "薄荷办公室", "en": "Mint Office"},
  "author": "Example Studio",
  "license": "UNLICENSED",
  "credit": "Repainted from Wild Breeze (Original Studio, MIT)."
}
```

对外共享前直接在生成的 `cast.json` 按实际填写 `name.zh`、`name.en`、`author`、`license`，保留并补齐 `credit` 的来源署名。`license` 是本包的许可，`credit` 描述上游归属。生成时也可传入 `--author`、`--license`。
