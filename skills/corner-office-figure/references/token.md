# 桌面小 Worker Token

Token 是桌角或助手排中的小道具。召唤搭档用角色包、骨架和 `skill.motion` 制作。Token 用 Three.js 静态几何和透明 WebP 制作。

## 可以直接复制的输入

在源码根目录用 `node skills/corner-office-figure/scripts/figure.mjs token init ./my-token`。同名目录必须是新的，目录名用作 Token ID。

| 文件 | 内容 |
| --- | --- |
| `token.json` | `{"id":"my-token","name":{"zh":"我的小人","en":"My token"}}` |
| `my-token.mjs` | `export default function build(g, mini)`。向 `g` 添加网格，返回 `undefined`。导入 `./kit.mjs` |
| `kit.mjs` | 脚手架为沙盒提供的几何工具跳板。仓库里已有同名公共模块 |
| `my-token.webp` | 选择器图标，透明 WebP，128×128，≤16 KB |
| `my-token-tile.webp` | 远景单格预览，透明 WebP，128×128，≤16 KB |
| `overview.webp` | 远景整张横向图集，128 px 高，按图格数每格 128 px 宽，≤16 KB/格 |
| `my-token-sizes.png` | 本地自检图。按原始尺寸打开，比较浅底和深底上的 128 / 64 / 34 / 24 px 图标 |

可运行示例见 [examples/token](../examples/token/)。修改 `.mjs` 后用 `token render <目录>` 生成图像，再用 `token check <目录>` 验收。更换 ID 时保持 JSON 中的 ID 和模块文件名一致。出图依赖 Edge 或 Chrome 的 WebGL 2。

成功时 `token check` 打印普通和 mini 的三角面数、X/Z 范围、Y 底/顶、X/Z 中心相对 ±0.12 上限的读数、包围盒体积和三个 WebP 的字节数。mini 面数含底座，几何读数按加底座前的模型计算。

## kit.mjs 速查

在款式模块中从 `./kit.mjs` 导入。参数 `p` 或 `g` 是父组，`c` 或 `color` 可用数字 `0xrrggbb`、字符串 `'#rrggbb'` 或下列色板导出。

| 导出 | 用法 |
| --- | --- |
| `box(p, x, y, z, w, h, d, c, r=0.04)` | 中心坐标与三轴全长。末尾填 `0` 关闭圆角 |
| `cylinder(p, x, y, z, u, h, c, v=u, n=14)` | Y 轴柱体，`u/v` 分别为顶/底半径，`n` 为圆周段数 |
| `ball(p, x, y, z, w, h, d, c)` | 椭球体，`w/h/d` 是半轴 |
| `rod(p, a, b, t, c)` | 从坐标数组 `a` 到 `b` 的圆杆，半径 `t` |
| `ring(p, x, y, z, rad, t, c, arc=Math.PI*2)` | XY 面环，主半径 `rad`、管半径 `t`、圆心角 `arc`（弧度） |
| `group(p, x=0, y=0, z=0)` | 建立局部坐标子组，旋转或平移一整组部件 |
| `turn(g, profile, color)` | 绕 Y 轴生成开放外壳，`profile` 为按高度递增的 `[[半径, 高度], …]` |
| `gleam(g, x, y, z, k=1)` | 加两枚浅色几何高光，`k` 调大小 |
| `ink` | `#143353` 深蓝 |
| `milk` | `#fff7de` 乳白 |
| `sea` | `#078c9e` 海青 |
| `foam` | `#60e3d6` 浅青 |
| `red` | `#ed3859` 红 |
| `gold` | `#efd47c` 金黄 |

`token init` 生成的沙盒 `kit.mjs` 用绝对文件 URL 指向初始化时的仓库，单独移动沙盒时只要原仓库可访问就能继续使用。仓库也迁移时，在新仓库根目录用 `token init ./kit-refresh` 生成跳板并复制其中的 `kit.mjs`，或直接更新旧跳板的导入 URL，保留自写的 `<id>.mjs` 和 `token.json`。

## 几何与材质

- Three.js 坐标，Y 向上、+Z 为正面。保持原点在底部中央。
- 范围按未加运行时底座的模型计。X 和 Z 都在 ±0.72 内，包围盒中心各偏离原点 ≤0.12，宽和深都 ≥0.18。底部 Y 为 −0.04 至 0.08，顶部 Y ≤1.25，高度 ≥0.45。视觉上先做约 1 单位高。
- 普通 ≤3,500 三角面，mini 含底座 ≤2,800 三角面。预算按内置几何实测最大 3,420 / 2,732 上取整，是本 Skill 的验收上限。用 `if (!mini)` 去掉小装饰。
- 只交静态 Mesh/Group，使用不透明标准材质和顶点色。运行时 `bake(g, false)` 把所有表面合成一个网格，每种样式的普通/mini 各用一批 `InstancedMesh`。使用现成几何工具可保证顶点属性一致。去掉贴图、自发光、透明材质、骨骼、实例、独立灯或 `userData.loose`。
- 普通模型运行时缩放 0.442，mini 缩放 0.188。mini 正下方的两层底座由运行时添加。校验器用同一套尺寸和材质合批，面数含这两层。

## 状态与远景

近景状态灯是位于底下的独立实例圆环，半径参数 0.885，经 0.206（普通）或 0.116（mini）缩放，垂直位置为 `at.y + scale * 0.071`。运行时使用 `busy #35e4d6`（浮起）、`ask #ffa82a`（抬升等待）、`failed #ff4166`（普通款侧倾）、`done #69ed97`（正常停驻）。模型不要画固定灯圈，保留底部空间让状态在不同背景上可见。

相机比例小于 45 且图集加载后，`overview.mjs` 用朝向相机的图片四边形绘制款式，另用水平四边形绘制最后一格的灯圈。图集槽从左到右是 `catalog.mjs` 键的插入顺序。当前是 boat、bottle、lantern、shell、sub、buoy、chip-clam、fiddler-qa、clap-gull、beacon-kid、灯圈，共 1408×128。新款追加后为 1536×128。选择器图标是独立的 `<id>.webp`，由选择器缩到 34 px。 `token render` 已把新图放在灯圈之前，替换已存在的款式时沿用原槽位。

## 注册到源码仓库

在有授权的目标源码副本执行以下操作。生成的跳板 `kit.mjs`、单格 `<id>-tile.webp` 与尺寸自检图 `<id>-sizes.png` 留在沙盒。

1. 把 `<id>.mjs`、`<id>.webp` 和生成的 `overview.webp` 放入 `src/tokens/`。
2. 在 `src/tokens/catalog.mjs` 的 Map 末尾追加 `['my-token', { name: '我的小人', en: 'My token' }]`。
3. 在 `src/tokens/models.mjs` 导入 `import myToken from './my-token.mjs'`，在 `builders` 追加 `'my-token': myToken`。ID 必须和 Map 键一致。
4. 在源码根目录运行 `node skills/corner-office-figure/scripts/figure.mjs token check --registered`，核对注册几何、图标和图集规格。检查近景款式、mini 和远景灯色。图集顺序仍需目视确认。

当前版本使用静态 `catalog` 与 `builders`，`move-in` 仅处理角色包。发布后，现有选择器从注册表自动显示新款。若以后需要本机单独导入，建议第一个接口是统一的 Token 注册表条目 `{id, name, build, icon, atlasSlot}`，让选择器、近景合批和图集共用同一清单。
