# 形象包格式（format 1）

一个形象包包含 `cast.json` 和它引用的模型、图片。安装好的插件可以直接用[个人形象](make-your-bot.md#中文)。让 AI 在看图确认后执行 `node skills/corner-office-figure/scripts/figure.mjs move-in --pack my-pack`，回到「换装 → 我的形象」选择它。

下面的 `casts/` 目录和 `tide.config.json` 用于源码预览及内置形象。把文件夹名写入 `casts` 后要重启预览（`npm start`）并刷新页面。改模型和 `cast.json` 只需刷新预览。

> English readers: the field names, limits and commands below are the whole contract. `npm run figure:check` answers in English and points at the exact field.

```
casts/my-pack/
  cast.json
  models/fox.gltf        主角
  models/fox-kit.gltf    助手
  portraits/fox.webp    头像，正方形
  portraits/fox-kit.webp
  photos/fox.webp       可选，主角和助手的合影
```

校验：

```
npm run figure:check -- casts/my-pack            # 全部检查，并给每个形象拍坐、走、派活三张图
npm run figure:check -- casts/my-pack --static   # 只查文件，不开浏览器
npm run figure:check -- casts/my-pack --only fox # 只看一个形象
npm run figure:check -- casts/my-pack --port 8940 # 拍图时用指定的端口
```

`✗` 必须改，`!` 是建议。图片默认在 `dist/figure-check/<包名>/`，用 `--out` 换位置，`--json` 输出机器可读的结果。有 `✗` 时退出码是 1。

## 一个完整的例子

```json
{
  "format": 1,
  "id": "my-pack",
  "name": { "zh": "森林朋友", "en": "Forest friends" },
  "author": "你的名字",
  "license": "MIT",
  "origin": "original",
  "figures": [
    {
      "lead": {
        "id": "fox",
        "name": { "zh": "赤狐", "en": "Fox" },
        "file": "models/fox.gltf",
        "portrait": "portraits/fox.webp",
        "height": 2.2,
        "color": "#d9773f",
        "rig": "animal",
        "gait": "walk"
      },
      "helper": {
        "id": "fox-kit",
        "name": { "zh": "小狐狸", "en": "Kit" },
        "file": "models/fox-kit.gltf",
        "portrait": "portraits/fox-kit.webp",
        "height": 1.0,
        "color": "#f0a266",
        "rig": "helper",
        "gait": "bounce"
      },
      "skill": {
        "motion": "ember",
        "name": { "zh": "点亮灯笼", "en": "Light the lantern" },
        "steps": {
          "zh": ["抬爪", "点亮", "守着火", "收拢", "收好"],
          "en": ["Lift a paw", "Light it", "Keep the flame", "Gather it", "Put it away"]
        }
      },
      "desk": "books",
      "seat": "lounge"
    }
  ]
}
```

## 包

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `format` | 是 | 现在是 `1` |
| `id` | 是 | 小写字母、数字和单个连字符，和文件夹同名 |
| `name` | 是 | `{ "zh": …, "en": … }` |
| `author` | 是 | 作者。公开发布前想清楚写什么名字 |
| `license` | 是 | 许可，例如 `MIT`、`CC-BY-4.0`。不打算公开就写 `UNLICENSED` |
| `origin` | 是 | `original` 是原创，`derived` 是改作 |
| `credit` | 改作时必填 | 改自哪里、原作者和原许可 |
| `figures` | 是 | 形象列表，见下 |
| `needs` | 否 | 依赖的其他包名，例如 `["wild"]`，用到别的包里的助手时写。办公室会自己把那些助手带上，不用再写进 `casts` |
| `shelf` | 否 | 换装时归到哪一架，不写就好 |

`file`、`portrait` 和 `photo` 都必须是包文件夹里的普通文件，通向外面的链接不算。

打包插件时，每个包的作者、许可、来源和 `credit` 会写进 `casts/CREDITS.md`。包里放了 `LICENSE`、`NOTICE` 或 `CREDITS`（可以带 `.md` 或 `.txt`）的话，也会一起带上。

请只放你有权分发的形象。知名角色、商标和别人的模型不适合放进公开的包。

## 形象

每个完整形象包含主角和助手。主角代表 Bot，助手用于派活演出。子 Worker 的工位及交接形象可以在换装面板单独设置。

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `lead` | 是 | 主角，见「身体」 |
| `helper` | 二选一 | 助手，见「身体」 |
| `helperId` | 二选一 | 直接借用已有助手的 `id`。不在本包里就把那个包写进 `needs` |
| `skill.motion` | 是 | 派活动作，从「动作模板」里选 |
| `skill.name` | 是 | 技能名，中英各一个 |
| `skill.steps` | 是 | 派活动作的五段说明，中英各五条，依次为准备、出场、干活、返回、收势。手办展台单独提供五种可选预览 |
| `desk` | 是 | 桌面道具 |
| `seat` | 是 | 椅子 |
| `photo` | 否 | 合影，建议 1170 × 783 的 WebP。没有就把两张头像并排 |
| `stage` | 否 | 展台配色 `ink`、`rim`、`floor`、`paper`、`glow`，都是 `#rrggbb`。不写就从主角的 `color` 推算 |
| `engine` | 否 | `claude`、`codex`、`gemini`、`antigravity`、`kimi`、`deepseek`、`opencode` 等。没有主人的助手用这种引擎时会穿上它 |
| `keywords` | 否 | 职业词列表 |
| `auto` | 否 | 写 `false` 就不参加自动分配，只能手动选 |

## 身体

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 全部包里唯一。发布以后不要改，别人保存的换装靠它 |
| `name` | 是 | 中英文名 |
| `file` | 是 | 包内的 `.gltf`，也兼容旧版 `.glb` |
| `portrait` | 是 | 包内的正方形 `.webp` 或 `.png`，透明底，建议 256 到 512 像素 |
| `height` | 是 | 在办公室里的高度。模型自己多大都行，会缩放到这个数 |
| `color` | 是 | 主色 `#rrggbb` |
| `rig` | 是 | 骨架类型 |
| `gait` | 否 | 走路或漂浮的方式，决定细节动作 |
| `style` | 否 | 只给 `humanoid`，手势风格 |
| `emitter` | 否 | 助手从哪根骨头出发。不写就用右手 |

桌子高 0.86，椅面高 0.37。常见主角高 2.0 到 2.5。

## 骨架

**要用到的骨头必须叫这些名字**，`L` 是角色自己的左边。其他骨头可以有，不会动。

| `rig` | 给谁用 | 必须有 | 有就会动 |
| --- | --- | --- | --- |
| `animal` | 主角首选 | `Hull` `PawL` `PawR` | `Face` `FootL` `FootR` `Tail` `Crest` `Pennant` `Bulb` `Steam` `Lens` `Shutter`，八足用 `L0`–`L3` `R0`–`R3` |
| `buddy` | 圆滚滚的小个子，坐高垫 | `Hull` `PawL` `PawR` | `Face` `FootL` `FootR` `WingL` `WingR` `Tail` `Crest` `Bulb` `Prop` `Cursor` `Steam` |
| `helper` | 助手 | `Hull` `PawL` `PawR` | `Face` `FootL` `FootR` `Crown` `Crest` `Pennant` `Tail` `Fire`，以及各 `gait` 用到的 `TrackL/R` `EarL/R` `JawL/R` `SensorL/R` `Bubble` `Brush` `Veil0`–`Veil5` `Tentacle0`–`Tentacle5` |
| `humanoid` | 有手肘和膝盖的人形，双手打字 | `Hull` `Rib` `Face`，以及 `Hip` `Knee` `Foot` `Sleeve` `Elbow` `Paw` 各 `L`/`R` | `Cape` `Hem` `Ribbon` |

- `Hull` 是身体，其他都是它的子孙。`Face` 是头，`PawL`/`PawR` 是手或前爪，`FootL`/`FootR` 是脚。
- `Hull` 的支点放在身体中段，手的支点放在肩膀，脚的支点放在髋部。
- 只绑旋转就够：办公室只转骨头，不移动它们。
- 不需要自带动画，带了也不会播放。

`gait` 可选值：

| `rig` | `gait` |
| --- | --- |
| `animal` | `walk` 走，`hop` 蛙坐，`wings` 有翅膀，`swim` 悬空游，`crawl` 八足 |
| `buddy` | `march` 走，`scuttle` 横走，`flutter` 扑翅，`glide` 漂，`hover` 悬停，`soar` 滑翔 |
| `helper` | `bounce` 通用；`cloud` `ray` `jelly` `bat` `paper` 会飞；`sail` `orbit` `drum` `crab` `flame` `tentacles` `tracks` `tripod` 各有自己的小动作 |

拿不准就用：主角 `animal` + `walk`，助手 `helper` + `bounce`。

## 动作模板

任何形象都能用任何一个。括号里是助手最后停在哪。

| `motion` | 看起来 |
| --- | --- |
| `sail` | 贴着地面展开，划出水波（地面） |
| `cloud` | 云朵聚拢，绕一圈回来（空中） |
| `drum` | 弹跳三次，踏拍子，滚回来（地面） |
| `sonar` | 侧身滑翔，一圈圈声波（地面） |
| `ember` | 火星飞出，涨成一团（地面） |
| `claw` | 落地展开，横着走三步（地面） |
| `orbit` | 扁平的徽章立起来展开（地面） |
| `thread` | 沿一根细线跳出去，再被收回（地面） |
| `bubble` | 吹成气泡，飘着起伏（空中） |
| `ink` | 滴下一滴，从小池里升起（地面） |
| `paper` | 一张纸滑过去，自己折好（地面） |
| `echo` | 飞起来倒挂着听，翻身回家（空中） |
| `freight` | 重重落地，推着包裹走（地面） |

## 桌面道具和椅子

`desk`：`bars` 数据柱，`parcel` 包裹，`microphone` 话筒，`camera` 摄影机，`books` 书堆，`server` 服务器，`brushes` 画笔筒，`globe` 星球仪，`arm` 机械臂。

`seat`：`captain` 船长椅，`workshop` 工坊椅，`studio` 工作椅，`lounge` 圆背椅，`ring` 环形坐垫（留给大尾巴），`lily` 荷叶凳（没有靠背，后背厚的形象用它）。

## 模型要求

| | 主角建议 | 主角上限 | 助手建议 | 助手上限 |
| --- | --- | --- | --- | --- |
| 三角面 | 30,000 | 80,000 | 15,000 | 45,000 |
| 文件 | 400 KB | 2 MB | 200 KB | 1 MB |
| `height` | 1.0 – 3.0 | | 0.6 – 1.3 | 主角的 0.9 倍 |

- 新形象用单个文本 glTF 2.0（`.gltf`）。缓冲用内嵌 data URI，不引用外部文件。制作工具用 `EXT_meshopt_compression` 和 `KHR_mesh_quantization`，只在内存中解压。仍可读取旧版 `.glb` 和 Draco 压缩模型。不支持 KTX2。
- 正好一个蒙皮（一个 armature）。网格可以有几个，合成一个最省。
- 坐标：Y 向上，**脸朝 +Z**，脚底在 `y = 0`，左右居中。漂浮的形象不用贴地。
- 颜色用顶点色 `COLOR_0`，可以不用贴图。头像 ≤ 1024 像素、≤ 400 KB。
- 可选的顶点属性 `_FINISH`（三个数：粗糙度、金属度、自发光）让一个网格有几种材质；`_LIDS`（三个数：闭眼后的 y、z，和是否眼皮的 0/1）让眼睛会眨。

坐姿检查看两处：身体不能插进椅背，也不能穿过桌面。超过 4% 的顶点会提醒，超过 12% 要改。先换一把椅子试试，多半就好了。

## 自己换上

```json
{
  "casts": ["my-pack", "wild", "makers", "buddies", "roles"],
  "members": [{ "bot": "我的 Bot 名字", "figure": "fox" }]
}
```

`figure` 写主角的 `id`。写在前面的包先分给还没有形象的 Bot。社区版自带的 `roles` 只提供岗位角色外观，不参加自动分配。它的 `extras` 用于随附的独立岗位，个人包仍使用 `figures` 定义完整搭档。也可以右键点成员，选择「换装」。

## 兼容约定

`format: 1` 从此只加可选字段，不改已有字段的含义，也不删动作、道具和椅子的名字。这里没有写到的字段一律忽略，`figure:check` 会列出来。一个包只能说自己的形象，改不了别的包。有一处必填项写错，整个包就先不用，页面上会提示。
