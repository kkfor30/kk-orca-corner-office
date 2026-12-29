# Way C: adopt a finished model

`.glb` and `.gltf` are safest, `.obj` `.fbx` `.ply` `.stl` work too. The script stands it up, turns it to the front, puts it on the floor, thins it out, moves its picture onto the points and gives it joints. `examples/mushroom.json` is a full example; `examples/loose_mushroom.py` makes the practice model for it.

First settle where the model comes from. Write `"mine": true` for the person's own work, otherwise `credit` (who made it, where from) and `license`. If nobody can say what allows sharing it, keep the pack private or take way B.

```json
{
  "credit": "Little robot by Someone, https://…",
  "license": "CC-BY-4.0",
  "lead": {"file": "robot.glb", "id": "found-robot", "name": {"zh": "小铁", "en": "Tin"}, "height": 2.1},
  "helperId": "call-rudder",
  "skill": {"motion": "claw", "name": {"zh": "…", "en": "…"}, "steps": {"zh": ["…", "…", "…", "…", "…"], "en": ["…", "…", "…", "…", "…"]}},
  "desk": "server",
  "seat": "studio"
}
```

Put model files beside the JSON or in a subfolder. Use relative paths in `file`. `helper` can be a second model with its own `file` and `id`; otherwise borrow one with `helperId` from `casts/wild/cast.json`, or sculpt one (way B) that belongs to this lead.

The run prints what it decided: the turn, the joints, and `found` with the heights it used. The finished lead is 1.5 tall (a helper 1.0), soles at 0, `x` to its left, `z` to its front. Correct it with these keys inside `lead` or `helper`:

| You see | Add |
| --- | --- |
| It faces sideways or backwards | `"turn": 180`. Counted from the file, so add to the number it printed |
| It lies on its back | `"up": "z"` |
| Head and body bend at the wrong height | `"joints": {"neck": 0.8}` |
| Arms do not move, or take the belly along | `"joints": {"arms": 0.3}`, the distance from the middle where an arm starts. `0` for none |
| Feet do not step | `"joints": {"feet": 0.2}`, the height where a foot ends. `0` for none |
| A tail or an antenna should swing | `"bones": {"Tail": {"at": [0, 0.4, -0.2], "box": [[-0.3, 0.1, -0.9], [0.3, 0.8, -0.2]]}}`. A bone on the head also needs `"parent": "Face"` |
| No eyes, or eyes that should blink | `"eyes": {"at": [0.14, 0.98], "size": 0.07, "iris": "6b4a34"}`. The model's own eyes stay as they are, unblinking |
| Over 30,000 triangles, or too coarse | `"triangles": 18000` |

Models with thin loose cloth, long hair or a sitting pose adopt badly. Say so early, and use the model as the picture for way B instead.
