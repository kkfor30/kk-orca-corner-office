---
name: corner-office-figure
description: Make someone's own Bot figure for the Orca seaside office: a lead that sits, walks and hands out work, plus the helper it summons. Use when a person wants to design, repaint, sculpt or import an avatar, mascot or 3D character for the office. 捏 Bot 形象、换装、做助手、导入 GLB 时使用。
---

# Corner Office figure

A figure is a **pair**: the lead is the Bot, the helper is the work it sends out. You design it, a script builds it, you look at the pictures and fix what you see. The person needs no 3D knowledge, so show pictures and talk about looks.

Start in a checkout of the office source (Node 22+). Check the tools, then see the existing silhouettes in the second image (`-small.png`).

```
node skills/corner-office-figure/scripts/figure.mjs doctor
npm ci  # once per fresh checkout, before building or taking pictures
node skills/corner-office-figure/scripts/figure.mjs look --pack wild --only wild-map
```

New models are text glTF 2.0 (`.gltf`), with one embedded buffer and no sidecar files. Keep those paths in `cast.json`. The tools encode geometry with `EXT_meshopt_compression` and `KHR_mesh_quantization`. Older `.glb` packs, including Draco, still load. Do not rename binary files.

All picture commands need Edge or Chrome with WebGL. They use a free loopback port by default. Add `--port 8962` to choose one. Stop any preview on that port first.

## 1. Agree on the idea

Ask at most three things, and only what you cannot guess from the request:

1. What does this Bot do, or who is it like? (A picture answers this too.)
2. Is there one thing it must have: a color, an object, a temper?
3. Will it be shared publicly?

Then write the **brief** in five lines and show it with your first pictures, not before them:

- **Outline**: the one shape you would still know as a black shadow. A trunk, a shell, a film strip. If you cannot name it, change the idea.
- **Colors**: three. One for most of the body, one light, one loud color for the token.
- **Token**: one object that tells the job.
- **Helper**: something the lead's world would really send out, with its own body plan. An elephant waters a bean sprout; a snail posts a letter with running shoes. A smaller copy of the lead is a miss.
- **Skill**: the moment the helper appears, as one of the 13 motions in `docs/figure-format.md`. Pick the motion that is literally how this helper would arrive, then name it and write its five steps.

Make figures the person may share: their own idea, their own pet, or a model whose license allows it. When they ask for a known character, keep the temper and the job, and give it a new body.

## 2. Pick the way

| | Take it when | Needs | Read |
| --- | --- | --- | --- |
| **A dress** | They like an office animal and want it to be theirs: colors, pattern, proportions, hat, scarf, glasses | No Blender | `references/dress.md` |
| **B sculpt** | They want a new creature from a sentence or a picture. The default when Blender is there | Blender 4.2+ | `references/sculpt.md` |
| **C adopt** | They already have a finished model file | Blender 4.2+ | `references/adopt.md` |

No Blender: pass on the download line that `doctor` prints, and offer A meanwhile. Read the reference of the way you picked before writing anything; each has an example in `examples/` to start from.

## 3. Build, look, fix

```
node skills/corner-office-figure/scripts/figure.mjs dress my-look.json  --pack my-bots      # A
node skills/corner-office-figure/scripts/figure.mjs build my-bot.py     --pack my-bots      # B
node skills/corner-office-figure/scripts/figure.mjs adopt my-model.json --pack my-bots      # C
```

Keep your recipe wherever the person keeps their files; the pack goes to `casts/my-bots/`, the pictures to `dist/corner-office-figure/my-bots/`. Sculpting wants 1.5 GB of free memory (`doctor` shows it) and takes well under a minute. Each run prints the paths of two pictures. **Open both every time**:

- `…-around.png`: four sides and the face. Judge the making.
- `…-small.png`: the size people really see, next to everyone who already lives in the office, then only the shadows. Judge the design.

Go through the list on each round and fix the first "no":

1. **Small**: at office size, is it clear what this is, and who?
2. **Shadow**: does the lead's outline differ from every neighbor? Does the helper's?
3. **Face**: are the eyes awake, level and well apart, with the light on the same side, and nothing covering them?
4. **Helper**: would you take it for a character of its own?
5. **Colors**: do the three colors read, and does the token stand out from the body?
6. **Craft**: from all four sides, is anything floating, poking through, torn or lying flat on the wrong side?

Expect three to five rounds. Big shapes first, details last. Two rounds without improvement mean the idea is the problem: return to the outline.

## 4. Finish

```
node skills/corner-office-figure/scripts/figure.mjs finish --pack my-bots
```

Inspect portraits, photo and all three check images. Check chair clearance and reach when seated, feet when walking and the helper during dispatch. The dispatch picture freezes a demo. Some helpers hover there (even `sonar`), then settle at their destination during a live handoff. Fix every `✗`. Read `!` as advice.

Use `--author <name>` and `--license <id>` only when agreed for the whole pack. The name will be public. Existing values are kept by default. New packs start with `Me` and `UNLICENSED`. Edit the pack’s `name` in `cast.json` once and later builds keep it.

## 5. Move in

Show the person the final pictures first. Only proceed when they explicitly approve the design. Run this on the computer where they use Orca, under their own account.

```
node skills/corner-office-figure/scripts/figure.mjs move-in --pack my-bots
```

The command validates the pack and copies its manifest and approved assets into `~/.corner-office/figures/my-bots/`. It leaves existing folders, plugin files and user settings alone. Use a new pack ID for a revision. In the installed 3D view, open the Bot's **Outfit**, find **My creations**, and select the new figure. Ask the person to pick it themselves. No rebuild or restart is needed.

To share, give the person the approved pack folder with its attribution and license. On another machine use the same command with the path to that folder. The standalone source preview reads only its configured casts.

## Done means

- `finish` ends with `0 to fix`.
- All six questions are answered yes by looking at the last pictures, not from memory.
- The person has seen the turntable, the photo and the sitting picture, and knows how to move it in.
