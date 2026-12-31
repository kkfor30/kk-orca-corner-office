# The figures

English · [简体中文](./figures.zh-CN.md) · [Back](../README.en.md)

Choose separate looks in **Outfit** or **Figures**. Each figure is listed with its signature move and ID. To set a main bot’s default look in `tide.config.json`, put `figure` inside a `members` entry. Identify that bot by its name (`bot`) or its stable ID (`id`). Replace the example name with your bot’s name.

```json
{
  "members": [
    { "bot": "Copy", "figure": "wild-orca" }
  ]
}
```

**Outfit → Reset** clears the manual outfit and uses the configured figure if it matches. To return to automatic assignment, remove that bot’s entry from `members`, reload the plugin, and use **Reset** if a manual outfit is still selected.

## Main Bot

In addition to the 39 built-in looks, you can [make your own](./make-your-bot.md#english) and choose it under **My figures**.

### Bay originals · 15

<table>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-polar.webp" alt="Polaris" width="96"><br><b>Polaris</b><br>Flag dash<br><code>wild-polar</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-breeze.webp" alt="Breeze" width="96"><br><b>Breeze</b><br>Halo levitation<br><code>wild-breeze</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-spark.webp" alt="Thunder" width="96"><br><b>Thunder</b><br>Starlight flip<br><code>wild-spark</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-surf.webp" alt="Wave" width="96"><br><b>Wave</b><br>Whirlwind spin<br><code>wild-surf</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-rudder.webp" alt="Paddle" width="96"><br><b>Paddle</b><br>Whirlwind spin<br><code>wild-rudder</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-map.webp" alt="Orrery" width="96"><br><b>Orrery</b><br>Radar sweep<br><code>wild-map</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-focus.webp" alt="Snap" width="96"><br><b>Snap</b><br>Spotlight pose<br><code>wild-focus</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-orca.webp" alt="Skipper" width="96"><br><b>Skipper</b><br>Juggling bounce<br><code>wild-orca</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-ink.webp" alt="Sorrel" width="96"><br><b>Sorrel</b><br>Orbital meditation<br><code>wild-ink</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-flare.webp" alt="Flare" width="96"><br><b>Flare</b><br>Orbital meditation<br><code>wild-flare</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/wild-cargo.webp" alt="Cargo" width="96"><br><b>Cargo</b><br>Hammer strike<br><code>wild-cargo</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/maker-drizzle.webp" alt="Drizzle" width="96"><br><b>Drizzle</b><br>Halo levitation<br><code>maker-drizzle</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/maker-dawdle.webp" alt="Dawdle" width="96"><br><b>Dawdle</b><br>Juggling bounce<br><code>maker-dawdle</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/ali-squirrel.webp" alt="Ali" width="96"><br><b>Ali</b><br>Starlight flip<br><code>ali-squirrel</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/maker-nightwatch.webp" alt="Nightwatch" width="96"><br><b>Nightwatch</b><br>Radar sweep<br><code>maker-nightwatch</code></td>
</tr>
</table>

### Job roles · 14

<table>
<tr>
<td align="center" width="20%"><img src="../casts/roles/portraits/studio.webp" alt="Studio" width="96"><br><b>Studio</b><br>Spotlight pose<br><code>studio</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/builder.webp" alt="Engineering" width="96"><br><b>Engineering</b><br>Hammer strike<br><code>builder</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/ops.webp" alt="IT operations" width="96"><br><b>IT operations</b><br>Radar sweep<br><code>ops</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/painter.webp" alt="Design" width="96"><br><b>Design</b><br>Whirlwind spin<br><code>painter</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/reader.webp" alt="Editorial" width="96"><br><b>Editorial</b><br>Orbital meditation<br><code>reader</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/roles/portraits/planner.webp" alt="Planning" width="96"><br><b>Planning</b><br>Juggling bounce<br><code>planner</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/debug.webp" alt="Debugger" width="96"><br><b>Debugger</b><br>Radar sweep<br><code>debug</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/architect.webp" alt="Architecture" width="96"><br><b>Architecture</b><br>Holographic console<br><code>architect</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/qa.webp" alt="QA" width="96"><br><b>QA</b><br>Starlight flip<br><code>qa</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/data.webp" alt="Data" width="96"><br><b>Data</b><br>Holographic console<br><code>data</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/roles/portraits/ai-dev.webp" alt="AI development" width="96"><br><b>AI development</b><br>Halo levitation<br><code>ai-dev</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/video.webp" alt="Video producer" width="96"><br><b>Video producer</b><br>Spotlight pose<br><code>video</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/research.webp" alt="Research" width="96"><br><b>Research</b><br>Hammer strike<br><code>research</code></td>
<td align="center" width="20%"><img src="../casts/roles/portraits/operations.webp" alt="Operations" width="96"><br><b>Operations</b><br>Flag dash<br><code>operations</code></td>
</tr>
</table>

### AI heroines · 10

<table>
<tr>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-claude.webp" alt="Honor student · Claude" width="96"><br><b>Honor student · Claude</b><br>Flag dash<br><code>moe-claude</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-codex.webp" alt="Ivory dragon · Codex" width="96"><br><b>Ivory dragon · Codex</b><br>Holographic console<br><code>moe-codex</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-gemini.webp" alt="Neon cat · Gemini" width="96"><br><b>Neon cat · Gemini</b><br>Spotlight pose<br><code>moe-gemini</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-deepseek.webp" alt="Whale maid · DeepSeek" width="96"><br><b>Whale maid · DeepSeek</b><br>Starlight flip<br><code>moe-deepseek</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-kimi.webp" alt="Moon reader · Kimi" width="96"><br><b>Moon reader · Kimi</b><br>Orbital meditation<br><code>moe-kimi</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-grok.webp" alt="Gothic pigtails · Grok" width="96"><br><b>Gothic pigtails · Grok</b><br>Orbital meditation<br><code>moe-grok</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-anti.webp" alt="Star traveller · Antigravity" width="96"><br><b>Star traveller · Antigravity</b><br>Halo levitation<br><code>moe-anti</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-qwen.webp" alt="Silk clouds · Qwen" width="96"><br><b>Silk clouds · Qwen</b><br>Whirlwind spin<br><code>moe-qwen</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-open.webp" alt="Terminal mechanic · OpenCode" width="96"><br><b>Terminal mechanic · OpenCode</b><br>Holographic console<br><code>moe-open</code></td>
<td align="center" width="20%"><img src="../casts/moe/portraits/moe-glm.webp" alt="Cyber muse · GLM" width="96"><br><b>Cyber muse · GLM</b><br>Hammer strike<br><code>moe-glm</code></td>
</tr>
</table>

## Worker

Smart match picks a pet by engine and uses a bottle for an unknown engine. You can also choose from 24 standees and 10 tokens. A pet previously assigned to a main bot stays in place until you choose a different look or press **Reset**.

### Model pets · 10

<table>
<tr>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-coral.webp" alt="Pixel Crab · Claude" width="96"><br><b>Pixel Crab · Claude</b><br>Flag dash<br><code>buddy-coral</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-capsule.webp" alt="Blue Bot · Codex" width="96"><br><b>Blue Bot · Codex</b><br>Holographic console<br><code>buddy-capsule</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-spectra.webp" alt="Neon banana · Gemini" width="96"><br><b>Neon banana · Gemini</b><br>Halo levitation<br><code>buddy-spectra</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-azure.webp" alt="Bubble Whale · DeepSeek" width="96"><br><b>Bubble Whale · DeepSeek</b><br>Whirlwind spin<br><code>buddy-azure</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-anti.webp" alt="Four-point star · Antigravity" width="96"><br><b>Four-point star · Antigravity</b><br>Hammer strike<br><code>buddy-anti</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-kimi.webp" alt="Lunar Bunny · Kimi" width="96"><br><b>Lunar Bunny · Kimi</b><br>Spotlight pose<br><code>buddy-kimi</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-open.webp" alt="Brick Terminal · OpenCode" width="96"><br><b>Brick Terminal · OpenCode</b><br>Radar sweep<br><code>buddy-open</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-grok.webp" alt="Orbit Red Panda · Grok" width="96"><br><b>Orbit Red Panda · Grok</b><br>Starlight flip<br><code>buddy-grok</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-qwen.webp" alt="Cloud dragon · Qwen" width="96"><br><b>Cloud dragon · Qwen</b><br>Juggling bounce<br><code>buddy-qwen</code></td>
<td align="center" width="20%"><img src="../casts/buddies/portraits/buddy-glm.webp" alt="Cyber bull · GLM" width="96"><br><b>Cyber bull · GLM</b><br>Juggling bounce<br><code>buddy-glm</code></td>
</tr>
</table>

### Bay pals · 14

<table>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-polar.webp" alt="Sail" width="96"><br><b>Sail</b><br><code>call-polar</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-breeze.webp" alt="Cloud" width="96"><br><b>Cloud</b><br><code>call-breeze</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-beat.webp" alt="Drummer" width="96"><br><b>Drummer</b><br><code>call-beat</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-surf.webp" alt="Sonar ray" width="96"><br><b>Sonar ray</b><br><code>call-surf</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-rudder.webp" alt="Rivet crab" width="96"><br><b>Rivet crab</b><br><code>call-rudder</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-star.webp" alt="Ringed star" width="96"><br><b>Ringed star</b><br><code>call-star</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-focus.webp" alt="Roll" width="96"><br><b>Roll</b><br><code>call-focus</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-orca.webp" alt="Bubbles" width="96"><br><b>Bubbles</b><br><code>call-orca</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-ink.webp" alt="Inkling" width="96"><br><b>Inkling</b><br><code>call-ink</code></td>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-flare.webp" alt="Echo" width="96"><br><b>Echo</b><br><code>call-flare</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../casts/wild/portraits/call-cargo.webp" alt="Parcel" width="96"><br><b>Parcel</b><br><code>call-cargo</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/call-sprout.webp" alt="Sprout" width="96"><br><b>Sprout</b><br><code>call-sprout</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/call-dash.webp" alt="Dash" width="96"><br><b>Dash</b><br><code>call-dash</code></td>
<td align="center" width="20%"><img src="../casts/makers/portraits/call-wake-bell.webp" alt="Ting" width="96"><br><b>Ting</b><br><code>call-wake-bell</code></td>
</tr>
</table>

### Tokens · 10

<table>
<tr>
<td align="center" width="20%"><img src="../src/tokens/boat.webp" alt="Boat" width="96"><br><b>Boat</b><br><code>boat</code></td>
<td align="center" width="20%"><img src="../src/tokens/bottle.webp" alt="Bottle" width="96"><br><b>Bottle</b><br><code>bottle</code></td>
<td align="center" width="20%"><img src="../src/tokens/lantern.webp" alt="Lantern" width="96"><br><b>Lantern</b><br><code>lantern</code></td>
<td align="center" width="20%"><img src="../src/tokens/shell.webp" alt="Shell" width="96"><br><b>Shell</b><br><code>shell</code></td>
<td align="center" width="20%"><img src="../src/tokens/sub.webp" alt="Sub" width="96"><br><b>Sub</b><br><code>sub</code></td>
</tr>
<tr>
<td align="center" width="20%"><img src="../src/tokens/buoy.webp" alt="Buoy" width="96"><br><b>Buoy</b><br><code>buoy</code></td>
<td align="center" width="20%"><img src="../src/tokens/chip-clam.webp" alt="Chip Clam" width="96"><br><b>Chip Clam</b><br><code>chip-clam</code></td>
<td align="center" width="20%"><img src="../src/tokens/fiddler-qa.webp" alt="Fiddler Crab" width="96"><br><b>Fiddler Crab</b><br><code>fiddler-qa</code></td>
<td align="center" width="20%"><img src="../src/tokens/clap-gull.webp" alt="Clap Gull" width="96"><br><b>Clap Gull</b><br><code>clap-gull</code></td>
<td align="center" width="20%"><img src="../src/tokens/beacon-kid.webp" alt="Beacon Kid" width="96"><br><b>Beacon Kid</b><br><code>beacon-kid</code></td>
</tr>
</table>
