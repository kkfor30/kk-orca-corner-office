# 召唤搭档 Helper

从 [paired.py](../examples/paired.py) 开始，或执行 `figure.mjs helper init <新文件.py>`。主角负责派发，搭档独立造型并用同一组 `skill` 配合。桌面工作状态小人走 [Token 路线](token.md)。

## 输入与配对

- 新建配对时 recipe 有 `CAST.lead`、`CAST.helper`、`CAST.skill`，并定义 `lead(f)`、`helper(f)`。两套 ID 唯一。首选主角 `animal/walk`、搭档 `helper/bounce`。
- 已有搭档可在 `cast.json` 用 `helperId` 借用。同包直接指定 ID，跨包把实际搭档所属的包加入 `needs`。例如 `buddy-open` 的 `call-cargo` 在 `wild`，`needs` 写 `["wild"]`。也可在换装输入的 `helper` 写 `id`、`base` 和 `paint`，生成可随包搬走的搭档。
- `skill.motion` 选一个召唤模板。 `skill.name` 填 zh/en，`skill.steps.zh` 和 `skill.steps.en` 各五个短语，和动作拍点顺序保持一致。完整 13 个模板、终点和输入字段见 [形象包格式](../../../docs/figure-format.md)。

## 包级元数据

`build` 首次生成的 `cast.json` 顶层 `name` 默认取包 ID，`author` 默认是 `Me`，`license` 默认是 `UNLICENSED`。

```json
{
  "name": {"zh": "邮差搭档", "en": "Mail Pair"},
  "author": "Example Studio",
  "license": "UNLICENSED"
}
```

共享前直接按实际填写生成的 `name.zh`、`name.en`、`author`、`license`，有上游素材时在 `credit` 记录来源与署名。原创包可省略 `credit`。`license` 是本包的许可，`credit` 描述上游归属。生成时也可传入 `--author`、`--license`。

## 坐标和挂接点

- Y 向上，脸朝 +Z，原点在两脚中间地面。角色自己的左为 +X。从正面看，`PawL` 在画面右侧。
- 搭档的 `height` 为 0.6–1.3，最多主角的 0.9 倍。新作优先 0.8–1.0，高幅抛出时先检查峰值高度。地面形象把最低顶点放在 y=0，允许偏离最多模型高度的 12%，悬浮步态为 35%。保持独立轮廓，别仅缩小主角。
- 一个骨架和一个蒙皮。主体根骨 `Hull` 放在身体中段；两前肢用 `PawL`、`PawR`，位于 `Hull` 下，关节放在实际转轴。 `Face`、`FootL/R` 可选，按名称由运行时驱动。专用步态需要相应部件时照 [形象包格式的骨架表](../../../docs/figure-format.md#骨架) 取名，例如履带用 `TrackL/R`，蝙蝠用 `EarL/R`；其它展示关节可保留静止。
- 常规动物主角由 `Reel` 或右前爪 `PawR` 起手。 `lead.emitter` 可指定主角骨骼的精确名字，适用于非 `walker` rig；留空由运行时按 rig 和道具选挂点。自定义骨骼的枢轴要在出手位置，别把它放在底面或藏在身体深处。抛线时搭档可加 `Thread` 骨骼标记线头，省略时使用身体上部的默认点。
- 搭档用内嵌 glTF 2.0 和顶点色，一个蒙皮，≤45,000 三角面、≤1 MB。建议 ≤15,000 面、≤200 KB。头像正方形，由 `finish` 生成。

## 五状态动作

`src/bay-motion.mjs` 的 `cue` 按动作模板映射到五阶段，总过程约 7.2 秒。运行时地方动作由 `rig/gait` 提供，召唤轨迹由 `motion` 提供。模型无需自带动画剪辑。

| 阶段 | 应看到的结果 |
| --- | --- |
| ready | 主角完成预备手势，搭档隐藏 |
| dispatch | 搭档从主角挂点出现，向目的地移动，轮廓逐渐打开 |
| work | 搭档在目的地可见，步态或部件有反馈。 `MOTIONS[motion].at` 决定预览在地面还是空中 |
| return | 搭档收回，返回轨迹与派发可不同 |
| rest | 搭档隐藏，主角复位。真实交接会省略演示停留期，并在目标位置稳定落位 |

`helper check --pack <包>` 离线检查依赖、配对、骨架、挂点、步态、包围高度及五阶段轨迹。`finish --pack <包>` 交付坐、走和派发的关键定格图，另用真实加载器采样五阶段骨骼变换与搭档显隐，并检查坐姿与桌椅的穿插、走路下陷。用派发图目视确认出手点和轮廓，需检查帧间穿插时播放完整动作。借用型包只生成自己的头像，预览同时展示借用搭档。
