<h1 align="center"><img src="docs/images/bay.svg" width="100%" alt="Corner Office"></h1>

<p align="center"><strong>在 Orca 侧栏里，看看谁在忙，谁在等你答复。</strong><br>
Bot 和助手分坐两层，点开成员了解进度。</p>

<p align="center"><a href="README.en.md">English</a> · <a href="#安装">安装</a> · <a href="docs/figures.zh-CN.md">形象图鉴</a> · <a href="#更新与迁移">更新与迁移</a></p>

打开 **Orca 桌面版 1.4.315+**。已配置 [Git 私仓访问](#从-github-安装) 后，复制整行到终端运行。

```sh
orca plugin install kkfor30/kk-orca-corner-office
```

红字 `approval_required` 表示[等待确认](#确认与打开)。也可以[用文件夹安装](#本地文件夹)。已有本地版请先看[迁移步骤](#更新与迁移)。

![中文日景。12 位示例成员分坐两层，屏幕上有 4 位在工作，测试正在等你确认。](docs/images/office-zh.webp)

<details>
<summary>再看两张实拍 · 夜晚的海湾和简洁视图</summary>

入夜后，工位和灯塔亮灯。点时钟可以看整座海湾。

![海湾夜景，办公室、岸边小屋和灯塔都亮着灯](assets/store/night.webp)

设备不能运行 3D 画面时，简洁视图仍能显示成员、助手和待确认事项。

![简洁视图按楼层列出成员和工作状态](assets/store/simple.webp)

</details>

## 安装

用 **Orca 桌面版 1.4.315 或更新版本**，打开一个工作区。在运行 Orca 的电脑上打开终端，Windows 可用 PowerShell。执行 `orca --version` 确认能找到命令。两种安装方式选一种即可，都不需要先构建。

### 从 GitHub 安装

当前仓库为私有，使用首页命令前，确保你的账号可读取[这个仓库](https://github.com/kkfor30/kk-orca-corner-office)，并且**运行 Orca 的电脑上的 Git 能直接读取它**。只在浏览器里登录还不够。可先运行

```sh
git ls-remote https://github.com/kkfor30/kk-orca-corner-office.git refs/tags/v1.22.0
```

能看到哈希和 `refs/tags/v1.22.0` 就找到了这个版本。Orca 调用 Git 时无法停下来让你登录。若需反复输入凭据，请先配置系统的 Git 凭据管理器，或在 GitHub CLI 登录正确账号后运行 `gh auth setup-git`。不要把令牌写进网址。

首页命令选取最新版本标签。只想安装本页版本，可以改用 `orca plugin install kkfor30/kk-orca-corner-office --ref v1.22.0`。这是直接从仓库安装。

### 本地文件夹

拿到可信的完整源码后，先解压。进入能看到 `orca-plugin.json` 的那层文件夹，在这里打开终端。第一行检查清单，通过后再执行第二行。

```sh
orca plugin validate .
orca plugin install .
```

保留这个文件夹，日后更新会重新读取它。直接从文件夹安装不需要 GitHub 登录。即使源码来自 GitHub，按文件夹安装也属于本地版。

### 确认与打开

1. **读红字。** 首次安装通常会出现 `approval_required`。这是 Orca 在等你确认，此时还没安装。其他错误请看[排错](#排错)。
2. **核对来源。** 检查仓库或本地路径、版本、插件编号和权限。Corner Office 会在本机运行代码。确认信任后，复制**自己终端最后一行包含 `--approve` 的完整命令**，粘贴并回车。指纹绑定这次安装的文件和权限，不能借用别人的。
3. **核对版本。** 运行 `orca plugin list`。找到对应编号，确认版本为 **1.22.0**，状态为 `running` 或 `idle`。通常不用重启。
4. **打开办公室。** 在 Orca 右侧栏点 **Corner Office**，或按安装来源选择下方命令。两版的图标和名字相同。

**GitHub 版**

```sh
orca plugin open kkfor30.kk-corner-office
```

**文件夹版**

```sh
orca plugin open local.kk-corner-office
```

## 第一次打开

- **还没有 Bot**　点「看看热闹的样子」，先体验 8 位示例成员。演示不发消息、不保存设置。可随时退出，在 Orca 新建第一个 Bot 后也会自动退出。
- **已有 Bot**　气泡表示正在工作，橙色名牌提示有事待确认。点「待确认」按成员查看，在卡片上点头像或名字能回到成员卡。点时钟切换办公室和海湾全景。
- **调整座位**　默认只看本机。打开「名册 → 座位」可重新打散，也能撤回一次。在 Orca 配对其他电脑后，到「座位与电脑」逐台开启。可以混着坐，也可以把几台电脑放在同一层。始终只有两层。

### 给 Bot 换个样子

<img src="docs/images/figures/maker-drizzle.webp" width="23%" alt="小雨和豆苗"> <img src="docs/images/figures/maker-dawdle.webp" width="23%" alt="慢慢和飞毛腿"> <img src="docs/images/figures/wild-orca.webp" width="23%" alt="虎鲸与水母搭档"> <img src="docs/images/figures/wild-breeze.webp" width="23%" alt="云朵和信使云">

点 Bot → **换装**，从[图鉴](docs/figures.zh-CN.md)里挑选 24 款带搭档的形象或 19 款通用岗位。换成工程、设计、产品等岗位时，原来的搭档和派活动作会保留。

想给 Bot 捏个专属搭档？在 3D 视图点 **换装 → 捏一个自己的**，填「像什么」和「什么脾气」，再点「复制给我的 AI」。自己粘贴给能看图、能运行命令的 AI，先看效果，满意后再让它装入。回到 **换装 → 我的形象** 选择新造型，无需重装插件。AI 读不到私仓时，可提供本地源码里的[制作工具](skills/corner-office-figure/SKILL.md)。[完整教程](docs/make-your-bot.md#中文)

## 更新与迁移

**已装过文件夹版？** 先运行 `orca plugin list` 看编号。切换来源时，Orca 把它们当作两个插件，设置和授权不会自动迁移。先记下座位和换装，备份自己的配置和形象包。

- **继续用本地版**　从新版文件夹重新运行 `orca plugin install .`，核对原编号和新路径。若已在原路径换好文件，则运行 `orca plugin update local.kk-corner-office`。只把新版放到另一个目录，旧版的更新命令仍会读旧目录。
- **本地版改用 GitHub**　先运行 `orca plugin disable local.kk-corner-office`，保留原数据。按上文从 GitHub 安装并核对新编号。需要回退时，先运行 `orca plugin disable kkfor30.kk-corner-office`，再运行 `orca plugin enable local.kk-corner-office`。
- **更新 GitHub 版**　运行 `orca plugin update kkfor30.kk-corner-office`。从版本标签安装的插件会跟随最新版本标签。需要确认新权限时，重新核对这次的提示。

**只想停用就用 `disable`。** 卸载会删除该编号的插件文件、授权和已存数据，Orca 也会尝试清理面板的浏览器存储。确认已备份并核对编号后，只运行对应的一条卸载命令。

- 卸载 GitHub 版　`orca plugin uninstall kkfor30.kk-corner-office`
- 卸载文件夹版　`orca plugin uninstall local.kk-corner-office`

## 权限与数据

- **本机代码**　清单声明 `trusted-worker` 和 `storage:own`。插件可以用当前用户权限运行本机代码，通过 Orca 命令行读取已开启电脑的成员、工作状态和待确认事项。请像安装本机程序一样核对来源。
- **查看详情**　查看待确认详情时可读取相关评论和本机图片附件。打开有回信的漂流瓶时，插件会读取对应会话的近期消息，提取匹配的回复。
- **真实操作**　集合不发消息。回复事项、派活、发漂流瓶会影响真实会话。「在浏览器打开」会配对本机浏览器，页面也能操作。插件休眠时，本机后台进程可以接管。
- **协作记录**　「显示提问和交接」默认关闭。打开后只查询本机协作库中的参与方、关联编号、时间和状态，不查询消息正文。此功能需要支持 SQLite 的 Node.js 22.16 或更新运行时。
- **个人形象**　复制的说明含 Bot 名和你填写的两项，由你决定发给谁。插件只读用户目录下的 `~/.corner-office/figures/`。两种安装来源在同一系统账号下可以看到同一批个人形象。

<details>
<summary>可选设置 · 固定形象、保护成员和本机预览</summary>

在独立源码副本里将 [tide.config.example.json](tide.config.example.json) 复制为 `tide.config.json`。例如，按名字指定虎鲸外观，也可用稳定的 `id` 代替 `bot`。

```json
{
  "members": [{ "bot": "My first bot", "figure": "wild-orca" }]
}
```

需要保护成员时，请在首次安装前准备好配置。将下例的 `my-server` 换成已配对电脑在 Orca 中的环境名，`sample-id` 换成实际 Bot 编号。受保护成员的待确认只显示数量，详情在原电脑处理。不要分享私人配置和带配置的构建产物。

```json
{
  "computers": [
    { "env": "local", "name": "Desk", "label": "书房" },
    { "env": "my-server", "name": "Lab", "label": "工作室" }
  ],
  "privateMembers": [{ "id": "sample-id", "computer": "Lab" }]
}
```

源码工具需要 Node.js 22+ 和 npm。运行 `npm run build` 后再运行 `orca plugin install ./dist/plugin`，可带入自己的初始设置。需要测试时先执行 `npm ci --ignore-scripts --no-audit --no-fund`，再执行 `npm test`。个人形象包的结构见[格式说明](docs/figure-format.md)。

运行 `npm start` 后打开 `http://127.0.0.1:8933/`，可只读预览本机 Orca 状态。按 Ctrl+C 退出。如果端口被占用，PowerShell 用 `$env:PORT=8934; npm start`，macOS 或 Linux 用 `PORT=8934 npm start`，然后访问 `http://127.0.0.1:8934/`。

</details>

## 排错

- **找不到 `orca`**　确认已安装桌面版、命令行工具在 PATH 中，重开终端再试。插件找不到命令时，可在个人配置的 `orca` 字段填写可执行文件绝对路径。
- **`git_auth_failed` 或找不到仓库**　先核对账号和仓库访问权，再到运行 Orca 的电脑上检查 Git 凭据。拿到完整源码也可以走文件夹安装。
- **`approval_stale`**　重新运行不带授权的原命令，再核对并使用本次生成的整行命令。
- **看不到侧栏**　先打开工作区，运行 `orca plugin list`。若为 `disabled`，把对应打开命令中的 `open` 换成 `enable` 运行，按提示确认。若为 `pending`，先完成授权。
- **没有 3D 画面**　3D 需要 WebGL 2 和硬件渲染，支持的核显也能用。无法使用时会自动进入简洁视图。

## 许可和署名

Corner Office 基于 [oil-oil/oil-orca-office](https://github.com/oil-oil/oil-orca-office) 改编。保留上游版权和 [MIT 许可](LICENSE)。新增代码和原创动物形象同样采用 MIT，Copyright (c) 2026 kkfor30。第三方依赖、素材和岗位形象来源见 [NOTICE](NOTICE.md)。

七位引擎伙伴的造型向相应的 AI 工具致意。本项目与 Orca 及相关公司没有关联，也未获其背书。名称和商标归各自所有者。
