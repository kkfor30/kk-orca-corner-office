# NOTICE

Corner Office is an independent community plugin. It is not published or endorsed by Orca or oil-oil.

## Based on oil-orca-office

Corner Office is a derivative of [oil-oil/oil-orca-office](https://github.com/oil-oil/oil-orca-office), Copyright (c) 2026 oil-oil, MIT License. The original license text and copyright line are kept unchanged in [LICENSE](./LICENSE).

From that project, unchanged or adapted:

- the office engine in `src/`: renderer, room building, crew movement and poses, weather, seasons, screens, and the panel around them (adapted);
- `assets/models/animations/walk-armature.gltf`, the original walk cycle in text glTF, omitting the unused proxy mesh normals;
- the bundling scripts for `assets/vendor/` (adapted).

The 19 animal outfits in `casts/roles` adapt the armature from `assets/models/bots/bot-brown-bear.glb` in [oil-orca-office](https://github.com/oil-oil/oil-orca-office). The original bear mesh and texture are excluded. The skeleton was fitted to the new animal meshes. The armature and walk cycle retain the upstream MIT notice.

## Made for this project

- the bay scene: the bay house, the sea, the lighthouse, the boats and everything outdoors;
- the specialist animals in `casts/roles`, including their geometry, markings, coats and portraits. Their rig is credited above. The original mesh data and textures are embedded in text glTF and loaded with the bundled JavaScript Draco decoder on demand.
- the figure packs `casts/wild`, `casts/makers` and `casts/buddies`: models, portraits, photos and skills;
- `skills/corner-office-figure`: the sculpting tools, the recipes and the wardrobe;
- `assets/treats/`, the six SVG controls for the bay;
- the six helper tokens and overview under `src/tokens/`, rendered from their 3D models;
- the three water-spray atlases for waves and celebrations under `src/perks/spray/`, rendered for this project;
- the window and dorsal fin icon and the community gallery screenshots under `assets/store/` and preview images under `docs/images/`;
- the figure pack format, the checks and the settings file.

These contributions, including the original animal figures, use the MIT License. Copyright (c) 2026 kkfor30.

The seven companions in `casts/buddies` pay tribute to Claude, Codex, Gemini, DeepSeek, Antigravity, Kimi and OpenCode. This project is independent of the companies behind these tools and has no endorsement from them. Names and trademarks belong to their respective owners.

七位引擎伙伴的造型向这些 AI 工具致意。本项目与相关公司没有关联，也未获其背书。名称及商标归各自所有者。

## Figures you add

A packed plugin lists the author, license, origin and credit of every pack it carries in `casts/CREDITS.md`, next to the license files of those packs. They keep their own terms.

## Bundled libraries

| What | Where | License |
| --- | --- | --- |
| [three.js](https://threejs.org) 0.188 | `assets/vendor/three.mjs` | MIT, `assets/vendor/THREE-LICENSE.txt` |
| [Draco](https://github.com/google/draco) glTF decoder | `assets/vendor/draco/` | Apache 2.0, `assets/vendor/draco/LICENSE.txt` |

The renderer is built without minification. Rebuild the JS files with `npm ci` and `npm run vendor`. See [the build entry](scripts/vendor.mjs) and [the JS level-of-detail implementation](scripts/simplify.mjs). The formatted JS decoder comes from the [three.js r188 distribution](https://github.com/mrdoob/three.js/tree/r188/examples/jsm/libs/draco/gltf) of [Google Draco](https://github.com/google/draco/tree/gltf_2.0_draco_extension). The [meshoptimizer](https://github.com/zeux/meshoptimizer) reference decoder in `assets/vendor/meshopt_decoder.mjs` is JavaScript under MIT, Copyright (c) 2016-2026 Arseny Kapoulkine. See `assets/vendor/MESHOPTIMIZER-LICENSE.txt`. The encoder is a development dependency only.
