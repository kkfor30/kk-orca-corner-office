---
name: corner-office-figure
description: 为 Orca Corner Office 捏主角、制作召唤搭档、换色换装、导入 GLB，或制作显示助手工作状态的桌面小 Worker Token。 Create, repaint or import a Corner Office figure, summon helper or desk token.
---

# Corner Office 捏形象

## 30 秒路线图

在 Corner Office 源码根目录运行。以下命令用 PowerShell。Node 22+，第一次在新仓库先执行 `npm ci`。

```powershell
$f = 'skills/corner-office-figure/scripts/figure.mjs'
```

沙盒里用 `--pack <目录>` 指定形象包，给 `parts`、`dress`、`build`、`finish` 加 `--out <目录>` 把预览也写进沙盒。

### 换色换装 · Dress

```powershell
node $f doctor --mode dress
node $f parts buddy-open --out ./dist/my-sandbox/parts
Copy-Item skills/corner-office-figure/examples/buddy-open.json ./dist/my-sandbox/my-look.json
node $f dress ./dist/my-sandbox/my-look.json --pack ./dist/my-sandbox/my-mint --out ./dist/my-sandbox/previews
node $f finish --pack ./dist/my-sandbox/my-mint --out ./dist/my-sandbox/previews
```

第 3 步后编辑 JSON 的 `base`、新 `id`、`name`、`paint`。用 `node $f bases` 列出所有可选主角和搭档（含 14 个通用岗位）。`parts` 列出当前基础模型的调色字母、部件编号、关节；换基础角色后重跑。默认沿用原搭档，岗位默认借用 `call-beat`。进阶字段见 [换装说明](references/dress.md)。

### 新建桌面小 Worker · Token

```powershell
node $f doctor --mode token
node $f token init ./my-desk-token
node $f token render ./my-desk-token
node $f token check ./my-desk-token
```

第 2 步后编辑目录内同名 `.mjs` 的形状和颜色，再改 `token.json` 里的中英文名。第 3 步在该目录生成三个 WebP 和 `./my-desk-token/my-desk-token-sizes.png`。第 4 步通过后按原始尺寸打开对照图，检查浅底和深底上的 128 / 64 / 34 / 24 px 轮廓。把款式加入可选列表时，按 [Token 注册步骤](references/token.md#注册到源码仓库) 操作。

### 新建主角与召唤搭档 · Helper

```powershell
node $f doctor --mode build
node $f helper init ./my-pair.py
node $f build ./my-pair.py --pack ./dist/my-sandbox/my-pair --out ./dist/my-sandbox/pair-previews
node $f helper check --pack ./dist/my-sandbox/my-pair
node $f finish --pack ./dist/my-sandbox/my-pair --out ./dist/my-sandbox/pair-previews
```

第 2 步后修改两个 ID、两套轮廓和配色，再改召唤动作及字幕。第一次先用模板的 `animal/walk`、`helper/bounce`、`drum`。详见 [召唤搭档](references/helper.md) 和 [塑形 API](references/sculpt.md)。有现成 GLB 或 glTF 时读 [导入说明](references/adopt.md)，用 `adopt <配置.json> --pack <包>` 替代 `build`，随后执行相同验收。

## 硬规格速查

| 对象 | 路径、字段与限制 | 检查 |
| --- | --- | --- |
| 换装输入 | UTF-8 JSON，必填 `base` 和新 `id`。ID 用小写字母、数字、单连字符。`helper` 重做搭档，`helperId` 借用，两者二选一或都省略 | `bases`、`parts`、`dress` |
| 形象包 | 写到 `casts/<包>/`，也可用 `--pack ./dist/<包>`。生成 `cast.json`、`models/`、`portraits/`，内联搭档另生成 `photos/`。包需 `format: 1`、`id`、`name`、`author`、`license`、`origin`、`figures`。每组含 `lead`、`helper` 或 `helperId`、`skill`、`desk`、`seat`。跨包借用写 `needs` | `helper check`、`finish` |
| 主角与搭档模型 | 新件用内嵌 glTF 2.0、一个蒙皮。Y 向上、脸朝 +Z、脚底 y=0。主角高 1–3、≤2 MB。搭档高 0.6–1.3、≤主角高度的 0.9、≤1 MB。头像正方形 ≤1024 px、≤400 KB | `finish`、`check --static`，朝向看正面图 |
| 形象面数 | 配方塑形建议预算为 **主角 30,000 / 搭档 15,000** 三角面。导入检查硬上限为 **主角 80,000 / 搭档 45,000** 三角面 | `build` 输出面数，`check --static` 和 `finish` 对超预算给建议、超上限报错 |
| 配对和动作 | 模板 `Hull` 下有 `PawL`、`PawR`。单个 `skill.motion` 驱动五状态；`skill.steps.zh/en` 各五条。留空 `lead.emitter` 用默认挂点；自定义值必须命中主角关节 | `helper check`、`finish` |
| Token | 独立目录，`token.json` 必填 `id`、`name.zh`、`name.en`；`<id>.mjs` 默认导出同步 `build(g, mini)`。Y 向上、+Z 正面，X/Z 在 ±0.72 内、居中；底部 Y 在 −0.04 到 0.08，高度 ≥0.45，顶部 Y ≤1.25。普通 ≤3,500 面，mini 含自动底座 ≤2,800 面。仅静态网格与不透明顶点色，灯圈由运行时提供 | `token check` |
| Token 图像 | `<id>.webp` 与 `<id>-tile.webp` 为 128×128 透明 WebP。 `overview.webp` 与目录顺序一致，最后一格留给灯圈 | `token render`、`token check --registered` |

## 常用参数与验收

| 参数 | 用法 |
| --- | --- |
| `--pack <包名或目录>` | 包名定位到 `casts/<包名>/`。用 `./dist/…/<包名>` 时，`cast.json`、模型和头像写进该目录 |
| `--out <目录>` | `parts`、`dress`、`build`、`finish` 支持。也可用于 `adopt`、`look`。省略时预览写到 `dist/corner-office-figure/<包名>/`，`parts` 写到同级的 `parts/` |

```powershell
node $f finish --pack ./dist/my-sandbox/my-mint --out ./dist/my-sandbox/previews
```

验收看 `finish` 的 `0 to fix`、`-around.png`、`-small.png` 与包内头像。坐、走和派发各出关键定格图。`helper check` 检查五阶段动作轨迹与挂点，`finish` 采样运行时骨骼，检查可见性和坐、走穿插。

## 最易踩坑的五项

| 遇到的问题 | 直接修复 |
| --- | --- |
| 缺依赖或画面起不来 | 仓库根目录运行 `npm ci`，再跑 `node $f doctor --mode dress`。如 WebGL 失败，把 `CHROME` 指到可用的 Edge 或 Chrome |
| 把搭档或岗位名当成基础 ID | `node $f bases` 后从 `lead` 行复制 ID。替换颜色键前跑 `node $f parts <基础ID>` |
| 借用搭档找不到 | 只填一个 `helperId`，或只写 `helper`；修改现成包时在 `cast.json` 的 `needs` 填搭档来源包，再跑 `node $f helper check --pack <包>` |
| 召唤点或比例错、坐姿穿模 | 删除无对应关节的 `lead.emitter`，降低 `helper.height`；椅背挡住时先试 `seat: "lily"`。重跑 `build` 或 `dress`，再跑 `finish` |
| 把桌面 Token 做成了带骨架的搭档 | 用 `node $f token init ./my-desk-token` 生成静态模板，删掉灯圈和手做的 mini 底座，重跑 `token render`、`token check` |

`[FAIL]` 给原因，`[FIX]` 给下一步。修改输入后重跑该步骤。建议用全新的 `my-*` 包名，保留用户已有成品。

主角包得到用户明确批准后，可在其 Orca 电脑上运行 `node $f move-in --pack <包>`，由用户在「换装 → 我的形象」中选择。共享形象包前按实际来源填写作者、许可和衍生归属。桌面 Token 的扩展入口见 Token 参考。
