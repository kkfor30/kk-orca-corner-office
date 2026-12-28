# 捏一个自己的 Bot · Make your own Bot

[中文](#中文) · [English](#english)

![住进办公室的小雨和慢慢](images/moved-in.webp)

## 中文

不用会建模。你说想要什么，你的 AI（Claude Code、Codex 等能运行命令、能看图的都行）来捏，你看图提意见。

制作工具在 `npm ci` 后生成内嵌数据的 `.gltf` 模型。已有的 `.glb` 形象包仍能直接使用。

### 复制这段话给你的 AI

在已安装的 3D 办公室点 Bot → **换装 → 捏一个自己的**。写下像什么、什么脾气，点「复制给我的 AI」。复制的文字带有 Bot 名、源码地址、制作步骤。你自己粘贴给 AI 后它才会收到。如果已在源码目录打开 AI，也可以自己填下面这段。

```
请先读 skills/corner-office-figure/SKILL.md，按它帮我做一个 Bot 形象，装进海湾办公室。
我的 Bot 叫____，负责____。
我想要的样子：____。
助手由你来想。每做完一版先把图给我看，我说好了再装进去。
```

“想要的样子”一句话就够，说清楚**像什么、什么颜色、什么脾气**最有用，比如“一只背信箱的蜗牛，慢吞吞但很可靠”。有参考图就一起发过去。

### 你会得到什么

- **一对形象**：主角是你的 Bot，助手是它派出去干活的那位。两个都会坐、会走、会眨眼，派活时有一段登场动作。
- 头像、合影，还有一个可以整包发给朋友的文件夹 `casts/你的包名/`。

| | | |
| --- | --- | --- |
| ![小雨和豆苗](../casts/makers/photos/maker-drizzle.webp) | ![慢慢和飞毛腿](../casts/makers/photos/maker-dawdle.webp) | ![阿栗和小橡果](../casts/makers/photos/ali-squirrel.webp) |
| 小雨是一只管浇水的小象，助手是刚发芽的豆苗 | 慢慢是背着信箱的蜗牛，助手是穿跑鞋的信封 | 阿栗是管档案的松鼠，助手是蹦蹦跳跳的橡果 |

这三对和[守夜与响叮当](../casts/makers/photos/maker-nightwatch.webp)都用这个 Skill 捏成。配方在 `skills/corner-office-figure/examples/`，可以让 AI 照着改。

### 三种做法，AI 会替你选

先装 Node.js 22 或更新版本。在新克隆里运行一次 `npm ci`。换装、雕刻、导入、看零件和预览都会拍图，和 `finish`、完整的 `figure:check` 一样需要支持 WebGL 的 Edge 或 Chrome。单独运行 `doctor`、`kit`、`move-in` 不用安装这些依赖或启动浏览器。

| 做法 | 适合 | 额外工具 | 电脑算一版 |
| --- | --- | --- | --- |
| 换装 | 喜欢办公室里现成的某只动物，想改颜色、花纹、身材，戴帽子围巾 | 无需 Blender | 约 10 秒 |
| 从零捏 | 想要一只全新的 | 免费的 [Blender 4.2+](https://download.blender.org/release/) | 20 到 30 秒 |
| 导入 | 手里已经有做好的 `.glb` 模型 | 免费的 Blender 4.2+ | 约 15 秒 |

让 AI 从零捏一对，实测大约 **15 分钟**：一个没见过这套工具的 AI 拿到和上面差不多的一段话，就做了松鼠档案员阿栗和它的橡果助手，改了三轮。你多聊几轮，就多花几轮的时间。

### 常见问题

**没装 Blender 怎么办？** 先用“换装”，不需要它。想从零捏再去装，下载便携版解压就行。AI 找不到时，会告诉你怎么指给它。

**第一版不好看？** 正常，通常要改几轮。直接说哪里不对：“眼睛太小”“看不出是蜗牛”“助手太像缩小版”。如果改了两轮还不对劲，多半是点子不够鲜明，换一个更容易认的轮廓。

**可以捏动画、游戏里的角色吗？** 请只做你有权分享的：自己的点子、自家宠物，或者许可允许的模型。喜欢某个角色，可以留下它的脾气和本事，换一副全新的身体。

**怎么分享给别人？** 把 `casts/你的包名/` 整个文件夹发过去，对方放进自己的 `casts/`，再对 AI 说“把这个形象包装进办公室”。发之前告诉 AI 署什么名字、用什么许可，署名会公开。

**怎么穿上？** 满意后让 AI 在运行 Orca 的电脑上执行 `node skills/corner-office-figure/scripts/figure.mjs move-in --pack my-bots`，把 `my-bots` 换成实际包名。脚本校验后把形象放进 `~/.corner-office/figures/my-bots/`，已有同名文件夹会保留，请给新版起个新包名。

回到安装好的插件，在「换装 → 我的形象」选它。插件只读这个文件夹，不用重启、修改配置或重新打包。本机配对网页也能用。单独运行的源码预览只读配置里的形象包。

**不想要了？** 点「恢复默认外观」。要移除包，把对应的包目录移出 `~/.corner-office/figures/` 即可。

**要花钱吗？** 除了你自己那份 AI 的用量，没有别的费用，也不会上传任何东西。

## English

No modelling skills needed. You say what you want, your AI (Claude Code, Codex, anything that can run commands and look at pictures) sculpts it, and you comment on the pictures.

Run `npm ci` once before making a figure. The tools write self-contained `.gltf` models. Existing `.glb` packs still work.

### Paste this to your AI

In the installed 3D view, select your bot, then **Outfit → Make your own**. Describe its looks and personality. Click **Copy for my AI** and paste the instructions into your AI chat. They include the bot name, source link and steps. The plugin sends nothing. If your AI already has the source open, you can also fill in this prompt.

```
Read skills/corner-office-figure/SKILL.md first, then follow it to make a figure for my Bot and move it into the seaside office.
My Bot is called ____ and it takes care of ____.
What I would like it to look like: ____.
You think of the helper. Show me the pictures after every round, and move it in once I say yes.
```

One sentence is enough for the look. **What it resembles, its colors and its temper** help the most: "a snail with a mailbox for a shell, slow but dependable". Send a reference picture along if you have one.

### What you get

- **A pair**: the lead is your Bot, the helper is the one it sends out to work. Both sit, walk and blink, and the helper has an entrance of its own.
- Portraits, a photo of the two, and one folder, `casts/your-pack/`, that you can hand to a friend.

The three pairs in the pictures above were made with this Skill: Drizzle, an elephant who waters things, with a freshly sprouted bean; Dawdle, a snail with a mailbox, with an envelope in running shoes; and Ali, a squirrel who keeps the files, with a bouncing acorn. Their recipes and the one for [Nightwatch and Ting](../casts/makers/photos/maker-nightwatch.webp) are in `skills/corner-office-figure/examples/`.

### Three ways, your AI picks one

Use Node.js 22 or later. Run `npm ci` once in a fresh checkout. Dress, sculpt, import, parts and look all take pictures, as do `finish` and a full `figure:check`. They need Edge or Chrome with WebGL. The standalone `doctor`, `kit` and `move-in` commands work without these packages or a browser.

| Way | When | Additional tools | One round on the computer |
| --- | --- | --- | --- |
| Dress up | You like one of the office animals and want other colors, a pattern, other proportions, a hat or a scarf | No Blender | about 10 seconds |
| Sculpt | You want something new | [Blender 4.2+](https://download.blender.org/release/), free | 20 to 30 seconds |
| Import | You already have a finished `.glb` model | Blender 4.2+, free | about 15 seconds |

A pair from scratch took about **15 minutes** in our test: an AI that had never seen these tools got little more than the paragraph above and made Ali, a squirrel archivist with an acorn helper, in three rounds. Every extra round you ask for adds its own time.

### Questions

**No Blender?** Dressing up works without it. To sculpt, the portable download is enough; unpack it and your AI will tell you how to point to it.

**The first round is ugly?** That is normal, expect a few. Say what is wrong: "the eyes are too small", "I can't tell it's a snail", "the helper is just a smaller copy". If two rounds do not help, the idea is usually too vague: choose a shape people know at a glance.

**Can it be a character from a film or a game?** Please make only what you may share: your own idea, your own pet, or a model whose license allows it. If you love a character, keep the temper and the talent and give it a new body.

**How do I share it?** Send the whole folder `casts/your-pack/`. The other person puts it into their own `casts/` and tells their AI to move the pack in. Tell your AI which name and license to put on it first; the name becomes public.

**How do I wear it?** Approve the pictures, then have your AI run `node skills/corner-office-figure/scripts/figure.mjs move-in --pack my-bots` on the computer running Orca. Replace `my-bots` with your pack ID. The command checks the files and copies them into `~/.corner-office/figures/my-bots/`. Use a new ID for revisions to keep the original intact.

Select it under **Outfit → My creations** in the installed plugin or its paired browser. The plugin only reads this folder. No restart, configuration change or rebuild is needed. The standalone source preview only uses the configured packs.

**Changed your mind?** Choose **Reset look**. To remove a pack, move its folder out of `~/.corner-office/figures/`.

**Does it cost anything?** Nothing beyond your own AI's usage, and nothing is uploaded.
