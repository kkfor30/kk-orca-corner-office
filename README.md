# Corner Office

简体中文 · [English](README.en.md) · [在线试玩](https://kkfor30.github.io/kk-orca-corner-office/) · [使用指南](docs/guide.zh-CN.md) · [形象图鉴](docs/figures.zh-CN.md)

在 [Orca](https://github.com/stablyai/orca) 桌面版的海湾办公室里看 Bot 和助手的实时进度。点开待确认事项就能回复，配对多台电脑后，还可以让不同电脑的团队分层入座。在线试玩使用模拟团队，无需安装。

![夕阳下的双层办公室，港湾与山丘分层显示工作状态](assets/store/cover.webp)

## 安装

使用 Orca 桌面版 `1.4.315+`。运行以下命令，按提示授权后在右侧栏打开 **Corner Office**。

```sh
orca plugin install kkfor30/kk-orca-corner-office
```

已通过 GitHub 安装的用户可运行 `orca plugin update kkfor30.kk-corner-office` 手动更新。

## 看交接，找人派活

- 在 **成员名册 → 座位与电脑** 选择分层方式。打开 **显示提问和交接**，就能沿着飞信看谁在交接。该功能只读参与方、时间和状态，不读取消息正文。
- 用 **老板道具 → 集合** 召集空闲成员开会，查看最近完成的任务，选人 **派一句话**。也可以点 Bot 发 **漂流瓶**，跟踪排队和回信。集合本身不会发消息，点 **发出** 才会送到对应会话。
- 点 **待确认** 查看问题，选好方案后点 **就这么定** 回传。想直接找到工位，可用 **潜望镜**。忙完后试试 **庆功**、**海鸥外卖** 和 **起浪**。

<p align="center">
  <a href="assets/store/gather-teamwork.webp"><img src="assets/store/gather-teamwork.webp" width="32%" alt="跟着飞信看跨层交接，在大厅集合点名，派一句话"></a>
  <a href="assets/store/member-bottle.webp"><img src="assets/store/member-bottle.webp" width="32%" alt="从成员菜单处理待确认事项，跟踪漂流瓶排队和回信"></a>
  <a href="assets/store/boss-perks.webp"><img src="assets/store/boss-perks.webp" width="32%" alt="打开六款老板道具，点「庆功」看鲸跃出海、金雨落下"></a>
</p>

## 给团队换装

**49 款主角**包括 15 款原创成员、10 款模型宠物、14 款通用岗位和 10 款模型萌娘。点 Bot → **换装**，按名字或岗位搜索。换上岗位造型后，原来的搭档和召唤动作会保留。

- 点 Bot → **助手小人**，或在 **换装 → 助手小人** 里单独选一款。**主题** 里可以为全员设置默认款。10 款桌面小人用来显示助手工作状态，换小人不会更换召唤搭档。
- 打开 **手办展台**，在四类主角、15 位召唤搭档和桌面小人之间切换。转动模型，预览技能，选定 Bot 应用造型，也可以撤销。
- 想自己捏形象，在 **换装 → [捏一个自己的](docs/make-your-bot.md#中文)** 复制提示词。[捏形象 Skill](skills/corner-office-figure/SKILL.md) 支持换色、原创主角与搭档配对、制作桌面小人。小模型也可以从 `doctor` 开始，按模板逐步生成、预览和检查。自制桌面小人需按说明在源码中注册。

<p align="center">
  <a href="assets/store/outfit-workers.webp"><img src="assets/store/outfit-workers.webp" width="32%" alt="搜索 49 款主角外观，给单个 Bot 选桌面助手小人"></a>
  <a href="assets/store/showcase-stand.webp"><img src="assets/store/showcase-stand.webp" width="32%" alt="在手办展台浏览六类模型，预览召唤动作，选 Bot 应用或撤销"></a>
  <a href="assets/store/festival-theme.webp"><img src="assets/store/festival-theme.webp" width="32%" alt="在主题里重放圣诞雪橇，挑选 10 款助手小人，或切换无 3D 简洁视图"></a>
</p>

## 换个时间看海湾

从 **主题** 切换昼夜和季节，重放圣诞极光雪橇、万圣幽灵船、春节龙灯或跨年烟花。想节省资源，点面板顶部的 **简洁视图**，无需 3D 也能查看成员、助手和待确认事项。

---

改编自 [Oil Office](https://github.com/oil-oil/oil-orca-office) · [MIT 许可](LICENSE) · [署名与第三方素材](NOTICE.md)

本项目由社区独立开发，未获 Orca 或相关公司背书。名称和商标归各自所有者。
