<p align="center">
  <img src="assets/readme/hero-zh.svg" width="100%" alt="Corner Office v1.23.0 · 与 Orca Bot 团队交互的 3D 海湾办公室 · 盯进度 · 原地审批 · 发消息派活">
</p>

<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a> · <a href="https://onorca.dev/plugins/kkfor30/kk-orca-corner-office">Orca 插件中心</a> · <a href="https://kkfor30.github.io/kk-orca-corner-office/">在线试玩（免安装）</a> · <a href="docs/guide.zh-CN.md">使用指南</a> · <a href="docs/figures.zh-CN.md">形象图鉴</a>
</p>

<a href="assets/store/cover.webp"><img src="assets/store/cover.webp" width="100%" alt="夕阳下，两个楼层分开显示两台电脑的 Bot、工作状态和待确认事项"></a>

> 把 Orca 里同时跑着的多个 Bot 和后台助手搬进一间海边 3D 办公室：配对电脑分层入座，不用来回切窗口，在侧栏就能盯进度、原地审批、直接往聊天框派活留言。

## 安装（已上架 Orca 插件中心）

已正式上架 **[Orca 官方社区插件中心](https://onorca.dev/plugins/kkfor30/kk-orca-corner-office)**：在 Orca 桌面版 `1.4.315+` 的插件中心搜 **Corner Office** 一键安装并支持自动更新，授权后从右侧栏打开。

```sh
orca plugin install kkfor30/kk-orca-corner-office   # 命令行安装
orca plugin update kkfor30.kk-corner-office         # 手动更新
```

## 直接在办公室和 Bot 交互

只有亲手点「发出」或「就这么定」才会发消息到对应聊天框，飞信只读状态不读正文；点任意 Bot → **打开** 可直达原会话，随时可切无 3D **简洁视图**。

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/gather-teamwork.webp"><img src="assets/store/gather-teamwork.webp" width="100%" alt="跟着飞信看跨层交接，在大厅集合点名，派一句话"></a><br>
      <strong>跨层飞信 &amp; 大厅派活</strong><br>
      沿飞信看清 Bot 协作，把空闲成员叫到大厅「派一句话」直达聊天框。
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/member-bottle.webp"><img src="assets/store/member-bottle.webp" width="100%" alt="从成员菜单处理待确认事项，跟踪漂流瓶排队和回信"></a><br>
      <strong>原地审批 &amp; 漂流瓶排队</strong><br>
      工位弹出「待确认」点就这么定直接回传；忙着的 Bot 扔漂流瓶等回信。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/boss-perks.webp"><img src="assets/store/boss-perks.webp" width="100%" alt="打开六款老板道具，点「庆功」看鲸跃出海、金雨落下"></a><br>
      <strong>六款老板道具</strong><br>
      潜望镜秒找工位，收工点「庆功」看鲸跃金雨，还有海鸥外卖和起浪。
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/outfit-workers.webp"><img src="assets/store/outfit-workers.webp" width="100%" alt="搜索 49 款主角外观，给单个 Bot 选桌面助手小人"></a><br>
      <strong>主角 + 单 Bot 助手小人换装</strong><br>
      双页签搜索 49 款主角，或单独给某个 Bot 指定桌角干活的小 Worker。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/showcase-stand.webp"><img src="assets/store/showcase-stand.webp" width="100%" alt="在手办展台浏览六类模型，预览召唤动作，选 Bot 应用或撤销"></a><br>
      <strong>六分类 3D 手办展台</strong><br>
      360° 预览召唤技能，选定 Bot 一键应用造型，随时单步撤销。
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/festival-theme.webp"><img src="assets/store/festival-theme.webp" width="100%" alt="在主题里重放圣诞雪橇，挑选 10 款助手小人，或切换无 3D 简洁视图"></a><br>
      <strong>节日大戏 &amp; 无 3D 简洁视图</strong><br>
      切昼夜、重放圣诞极光与春节龙灯、挑 10 款桌面小人，或关 3D 轻量审批。
    </td>
  </tr>
</table>

## 49 款手办 + 10 款桌面小人

<a href="assets/readme/cast-wall.webp"><img src="assets/readme/cast-wall.webp" width="100%" alt="49 款主角与 10 款桌面小人全家福"></a>

**15 位海洋原创 · 10 款主流模型萌宠 · 10 位模型萌娘 · 14 款带道具岗位**（换岗保留原有召唤搭档），搭配 **10 款桌面小人**（支持单 Bot 专属或全员默认）与 **15 位召唤搭档**。[查看完整图鉴 →](docs/figures.zh-CN.md)

## 用内置 Skill 给 Bot DIY 形象

仓库自带 **[`corner-office-figure` 捏形象 Skill](skills/corner-office-figure/SKILL.md)**——不用会建模，对 AI 说出想法、看图微调就能做专属 3D 角色，模板与报错提示已针对轻量/中等模型专门优化。

<p align="center">
  <a href="docs/images/moved-in.webp"><img src="docs/images/moved-in.webp" width="680" alt="用 Skill 捏出的小象小雨和蜗牛慢慢在海湾办公室工作"></a><br>
  <em>小象「小雨」与蜗牛「慢慢」均由 AI 用内置 Skill 捏成。</em>
</p>

- **换色换装（Dress）**：基于任意内置角色改色微调，**免 Blender**，约 10 秒出预览。
- **从零捏一对（Build）**：免费 Blender 4.2+ 雕主角与搭档，自动烘头像并自检坐/走/派发穿模。
- **导入与桌面小人（Adopt / Token）**：支持接现有 `.glb` 模型，或按模板自制桌面小人（自制小人需源码注册）。

点 Bot → **换装 → 捏一个自己的** 复制提示词给 AI，满意后 `move-in` 进 `~/.corner-office/figures/` 即可在 **换装 → 我的形象** 直接穿——**不用重启、不改插件，自动更新绝不覆盖**，还能打包发朋友共用。[DIY 教程](docs/make-your-bot.md#中文) · [Skill 说明](skills/corner-office-figure/SKILL.md)

---

改编自 [Oil Office](https://github.com/oil-oil/oil-orca-office) · [MIT 许可](LICENSE) · [署名与第三方素材](NOTICE.md) · 社区独立项目，未获 Orca 或相关公司背书，商标归各自所有者。
