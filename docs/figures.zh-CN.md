# 图鉴

[English](./figures.md) · 简体中文 · [返回](../README.md)

在 **换装** 或 **手办展台** 分别设置主 Bot 和子 Worker。图下列出招牌动作和形象编号。要在 `tide.config.json` 中指定主 Bot 的默认外观，把 `figure` 写在 `members` 数组的一项里，并用 `bot`（名称）或 `id`（稳定 ID）指定成员。请把示例中的名称换成你的 Bot 名称。

```json
{
  "members": [
    { "bot": "Copy", "figure": "wild-orca" }
  ]
}
```

点 **换装 → 恢复默认** 清除手选外观，有匹配的配置时会采用该形象。要恢复自动分配，删除 `members` 中对应的配置项并重新加载插件，若还有手选外观，再点 **恢复默认**。

## 主 Bot 形象

39 款内置形象之外，还可以 [捏一个自己的](./make-your-bot.md#中文)，在「我的形象」里换上。

### 海湾原创 · 15

<table>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-polar.webp" alt="北辰" width="96"><br><b>北辰</b><br>挥旗冲刺<br><code>wild-polar</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-breeze.webp" alt="云朵" width="96"><br><b>云朵</b><br>光环悬浮<br><code>wild-breeze</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-spark.webp" alt="雷鸣" width="96"><br><b>雷鸣</b><br>星光后空翻<br><code>wild-spark</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-surf.webp" alt="电波" width="96"><br><b>电波</b><br>旋风转身<br><code>wild-surf</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-rudder.webp" alt="桨轮" width="96"><br><b>桨轮</b><br>旋风转身<br><code>wild-rudder</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-map.webp" alt="星罗" width="96"><br><b>星罗</b><br>雷达扫描<br><code>wild-map</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-focus.webp" alt="快门" width="96"><br><b>快门</b><br>聚光亮相<br><code>wild-focus</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-orca.webp" alt="浪花" width="96"><br><b>浪花</b><br>弹跳杂耍<br><code>wild-orca</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-ink.webp" alt="蘸墨" width="96"><br><b>蘸墨</b><br>星轨冥想<br><code>wild-ink</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-flare.webp" alt="追光" width="96"><br><b>追光</b><br>星轨冥想<br><code>wild-flare</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-cargo.webp" alt="山丘" width="96"><br><b>山丘</b><br>重锤冲击<br><code>wild-cargo</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/maker-drizzle.webp" alt="小雨" width="96"><br><b>小雨</b><br>光环悬浮<br><code>maker-drizzle</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/maker-dawdle.webp" alt="慢慢" width="96"><br><b>慢慢</b><br>弹跳杂耍<br><code>maker-dawdle</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/ali-squirrel.webp" alt="阿栗" width="96"><br><b>阿栗</b><br>星光后空翻<br><code>ali-squirrel</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/maker-nightwatch.webp" alt="守夜" width="96"><br><b>守夜</b><br>雷达扫描<br><code>maker-nightwatch</code></td>
</tr>
</table>

### 岗位角色 · 14

<table>
<tr>
<td align="center" width="20%"><img src="../casts/roles/portraits/studio.webp" alt="录制" width="96"><br><b>录制</b><br>聚光亮相<br><code>studio</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/builder.webp" alt="工程" width="96"><br><b>工程</b><br>重锤冲击<br><code>builder</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/ops.webp" alt="运维" width="96"><br><b>运维</b><br>雷达扫描<br><code>ops</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/painter.webp" alt="设计" width="96"><br><b>设计</b><br>旋风转身<br><code>painter</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/reader.webp" alt="内容" width="96"><br><b>内容</b><br>星轨冥想<br><code>reader</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/roles/portraits/planner.webp" alt="产品" width="96"><br><b>产品</b><br>弹跳杂耍<br><code>planner</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/debug.webp" alt="调试" width="96"><br><b>调试</b><br>雷达扫描<br><code>debug</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/architect.webp" alt="架构" width="96"><br><b>架构</b><br>全息操控<br><code>architect</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/qa.webp" alt="测试" width="96"><br><b>测试</b><br>星光后空翻<br><code>qa</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/data.webp" alt="数据" width="96"><br><b>数据</b><br>全息操控<br><code>data</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/roles/portraits/ai-dev.webp" alt="AI 研发" width="96"><br><b>AI 研发</b><br>光环悬浮<br><code>ai-dev</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/video.webp" alt="视频制片" width="96"><br><b>视频制片</b><br>聚光亮相<br><code>video</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/research.webp" alt="科研" width="96"><br><b>科研</b><br>重锤冲击<br><code>research</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/operations.webp" alt="运营" width="96"><br><b>运营</b><br>挥旗冲刺<br><code>operations</code></td>
</tr>
</table>

### 模型萌娘 · 10

<table>
<tr>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-claude.webp" alt="优等生 · Claude" width="96"><br><b>优等生 · Claude</b><br>挥旗冲刺<br><code>moe-claude</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-codex.webp" alt="小白龙 · Codex" width="96"><br><b>小白龙 · Codex</b><br>全息操控<br><code>moe-codex</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-gemini.webp" alt="异色瞳猫娘 · Gemini" width="96"><br><b>异色瞳猫娘 · Gemini</b><br>聚光亮相<br><code>moe-gemini</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-deepseek.webp" alt="鲸鱼女仆 · DeepSeek" width="96"><br><b>鲸鱼女仆 · DeepSeek</b><br>星光后空翻<br><code>moe-deepseek</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-kimi.webp" alt="月相少女 · Kimi" width="96"><br><b>月相少女 · Kimi</b><br>星轨冥想<br><code>moe-kimi</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-grok.webp" alt="哥特双马尾 · Grok" width="96"><br><b>哥特双马尾 · Grok</b><br>星轨冥想<br><code>moe-grok</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-anti.webp" alt="星轨宇航 · Antigravity" width="96"><br><b>星轨宇航 · Antigravity</b><br>光环悬浮<br><code>moe-anti</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-qwen.webp" alt="千问大小姐 · Qwen" width="96"><br><b>千问大小姐 · Qwen</b><br>旋风转身<br><code>moe-qwen</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-open.webp" alt="终端工装 · OpenCode" width="96"><br><b>终端工装 · OpenCode</b><br>全息操控<br><code>moe-open</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-glm.webp" alt="赛博清言娘 · GLM" width="96"><br><b>赛博清言娘 · GLM</b><br>重锤冲击<br><code>moe-glm</code></td>
</tr>
</table>

## 子 Worker 形象

智能匹配按引擎选择模型宠物，无法识别时用漂流瓶。也可手动选择以下 24 款立牌或 10 款通用信物。旧版曾给主 Bot 选过的宠物仍可保留，点「恢复默认」可回到主 Bot 形象池。

### 模型宠物 · 10

<table>
<tr>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-coral.webp" alt="像素橘蟹 · Claude" width="96"><br><b>像素橘蟹 · Claude</b><br>挥旗冲刺<br><code>buddy-coral</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-capsule.webp" alt="蓝白小机 · Codex" width="96"><br><b>蓝白小机 · Codex</b><br>全息操控<br><code>buddy-capsule</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-spectra.webp" alt="悬浮霓虹蕉 · Gemini" width="96"><br><b>悬浮霓虹蕉 · Gemini</b><br>光环悬浮<br><code>buddy-spectra</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-azure.webp" alt="大胖蓝鲸 · DeepSeek" width="96"><br><b>大胖蓝鲸 · DeepSeek</b><br>旋风转身<br><code>buddy-azure</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-anti.webp" alt="反重力四角星灵 · Antigravity" width="96"><br><b>反重力四角星灵 · Antigravity</b><br>重锤冲击<br><code>buddy-anti</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-kimi.webp" alt="月球宇航兔 · Kimi" width="96"><br><b>月球宇航兔 · Kimi</b><br>聚光亮相<br><code>buddy-kimi</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-open.webp" alt="终端积木仔 · OpenCode" width="96"><br><b>终端积木仔 · OpenCode</b><br>雷达扫描<br><code>buddy-open</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-grok.webp" alt="星环小红熊猫 · Grok" width="96"><br><b>星环小红熊猫 · Grok</b><br>星光后空翻<br><code>buddy-grok</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-qwen.webp" alt="紫云小瑞龙 · Qwen" width="96"><br><b>紫云小瑞龙 · Qwen</b><br>弹跳杂耍<br><code>buddy-qwen</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-glm.webp" alt="赛博智牛 · GLM" width="96"><br><b>赛博智牛 · GLM</b><br>弹跳杂耍<br><code>buddy-glm</code></td>
</tr>
</table>

### 海湾小搭档 · 14

<table>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-polar.webp" alt="巡航帆" width="96"><br><b>巡航帆</b><br><code>call-polar</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-breeze.webp" alt="信使云" width="96"><br><b>信使云</b><br><code>call-breeze</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-beat.webp" alt="小鼓手" width="96"><br><b>小鼓手</b><br><code>call-beat</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-surf.webp" alt="声呐鳐" width="96"><br><b>声呐鳐</b><br><code>call-surf</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-rudder.webp" alt="扳手蟹" width="96"><br><b>扳手蟹</b><br><code>call-rudder</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-star.webp" alt="环星" width="96"><br><b>环星</b><br><code>call-star</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-focus.webp" alt="小胶卷" width="96"><br><b>小胶卷</b><br><code>call-focus</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-orca.webp" alt="泡泡水母" width="96"><br><b>泡泡水母</b><br><code>call-orca</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-ink.webp" alt="墨斗章鱼" width="96"><br><b>墨斗章鱼</b><br><code>call-ink</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-flare.webp" alt="回声蝠" width="96"><br><b>回声蝠</b><br><code>call-flare</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-cargo.webp" alt="快递箱" width="96"><br><b>快递箱</b><br><code>call-cargo</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/call-sprout.webp" alt="豆苗" width="96"><br><b>豆苗</b><br><code>call-sprout</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/call-dash.webp" alt="飞毛腿" width="96"><br><b>飞毛腿</b><br><code>call-dash</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/call-wake-bell.webp" alt="响叮当" width="96"><br><b>响叮当</b><br><code>call-wake-bell</code></td>
</tr>
</table>

### 通用信物 · 10

<table>
<tr>
<td align="center" width="20%"><img src="../src/tokens/boat.webp" alt="纸船" width="96"><br><b>纸船</b><br><code>boat</code></td>
<td align="center" width="20%"><img src="../src/tokens/bottle.webp" alt="漂流瓶" width="96"><br><b>漂流瓶</b><br><code>bottle</code></td>
<td align="center" width="20%"><img src="../src/tokens/lantern.webp" alt="小灯笼" width="96"><br><b>小灯笼</b><br><code>lantern</code></td>
<td align="center" width="20%"><img src="../src/tokens/shell.webp" alt="海螺" width="96"><br><b>海螺</b><br><code>shell</code></td>
<td align="center" width="20%"><img src="../src/tokens/sub.webp" alt="小潜艇" width="96"><br><b>小潜艇</b><br><code>sub</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../src/tokens/buoy.webp" alt="浮标" width="96"><br><b>浮标</b><br><code>buoy</code></td>
<td align="center" width="20%"><img src="../src/tokens/chip-clam.webp" alt="芯片蚌" width="96"><br><b>芯片蚌</b><br><code>chip-clam</code></td>
<td align="center" width="20%"><img src="../src/tokens/fiddler-qa.webp" alt="招潮蟹" width="96"><br><b>招潮蟹</b><br><code>fiddler-qa</code></td>
<td align="center" width="20%"><img src="../src/tokens/clap-gull.webp" alt="拍板鸥" width="96"><br><b>拍板鸥</b><br><code>clap-gull</code></td>
<td align="center" width="20%"><img src="../src/tokens/beacon-kid.webp" alt="灯塔仔" width="96"><br><b>灯塔仔</b><br><code>beacon-kid</code></td>
</tr>
</table>
