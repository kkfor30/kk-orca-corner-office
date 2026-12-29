<p align="center">
  <img src="assets/readme/hero-en.svg" width="100%" alt="Corner Office v1.23.0 · Interactive 3D headquarters for Orca bots · Track progress · Approve in place · Dispatch tasks">
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong> · <a href="https://onorca.dev/plugins/kkfor30/kk-orca-corner-office">Orca Community Plugins</a> · <a href="https://kkfor30.github.io/kk-orca-corner-office/">Try online (no install)</a> · <a href="docs/guide.md">User guide</a> · <a href="docs/figures.md">Figure catalog</a>
</p>

<a href="assets/store/cover.webp"><img src="assets/store/cover.webp" width="100%" alt="Track bots and pending reviews on two computers, one floor each, at sunset."></a>

> Put your Orca bots and background helpers into one live 3D seaside office—each paired computer gets a floor, so you can track everyone, unblock approvals, and send tasks straight to chat without tab-hunting.

## Install (Orca Community Plugins)

Listed on **[Orca Community Plugins](https://onorca.dev/plugins/kkfor30/kk-orca-corner-office)**: search **Corner Office** in Plugins on Orca Desktop `1.4.315+` for one-click install and automatic updates, then open it in the right sidebar.

```sh
orca plugin install kkfor30/kk-orca-corner-office   # CLI install
orca plugin update kkfor30.kk-corner-office         # Manual update
```

## Interact with your bots directly

Nothing sends on its own—tasks, notes, and approvals reach chat only when you press **Send** or **Confirm**, and handoff envelopes never read message bodies. Click any bot → **Open** to jump to its chat, or switch to 2D **Simple view** anytime.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/gather-teamwork.webp"><img src="assets/store/gather-teamwork.webp" width="100%" alt="Follow a handoff between floors, gather idle bots in the lobby and send a task."></a><br>
      <strong>Handoffs &amp; lobby dispatch</strong><br>
      Watch envelopes fly across floors, gather idle bots, and send the next task straight to chat.
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/member-bottle.webp"><img src="assets/store/member-bottle.webp" width="100%" alt="Review requests from the bot menu and track queued bottles and replies."></a><br>
      <strong>In-place reviews &amp; bottles</strong><br>
      Click Confirm right at the desk, or drop a bottle for a busy bot and catch replies below.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/boss-perks.webp"><img src="assets/store/boss-perks.webp" width="100%" alt="Explore six perks and celebrate with a breaching whale and a shower of gold."></a><br>
      <strong>Six boss perks</strong><br>
      Spot desks with the periscope, celebrate launches with a breaching whale &amp; gold rain, or call gull delivery.
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/outfit-workers.webp"><img src="assets/store/outfit-workers.webp" width="100%" alt="Search 49 outfits and choose a desk helper for an individual bot."></a><br>
      <strong>Two-tab Wardrobe</strong><br>
      Search 49 character looks, then switch tabs to pick a dedicated 3D desk helper for that bot.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/showcase-stand.webp"><img src="assets/store/showcase-stand.webp" width="100%" alt="Browse six categories in the 3D gallery, preview a summon, apply a look or undo it."></a><br>
      <strong>Six-collection 3D Stand</strong><br>
      Spin models 360°, preview summon moves, apply to any bot in one click, and undo anytime.
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/festival-theme.webp"><img src="assets/store/festival-theme.webp" width="100%" alt="Replay the sleigh ride, pick one of 10 desk helpers or switch to 2D."></a><br>
      <strong>Holiday shows &amp; 2D mode</strong><br>
      Switch time of day, replay Christmas sleighs &amp; lanterns, pick 10 desk helpers, or use Simple view.
    </td>
  </tr>
</table>

## 49 characters + 10 desk helpers

<a href="assets/readme/cast-wall.webp"><img src="assets/readme/cast-wall.webp" width="100%" alt="49 characters and 10 desk helper tokens"></a>

**15 Bay Originals · 10 Model Pets · 10 Model Anime Characters · 14 Job Specialists** (job outfits keep the bot’s summon), paired with **10 desk helper tokens** (per-bot or team default) and **15 summoned companions**. [Full catalog →](docs/figures.md)

## DIY your own bot looks with the built-in Skill

Includes the **[`corner-office-figure` Skill](skills/corner-office-figure/SKILL.md)**—no 3D skills needed. Describe a character to your AI and iterate on previews; templates and fix-hint checks are tuned for **light and mid-sized models** too.

<p align="center">
  <a href="docs/images/moved-in.webp"><img src="docs/images/moved-in.webp" width="680" alt="Drizzle the elephant and Dawdle the snail sculpted by AI with the Skill"></a><br>
  <em>Drizzle the elephant and Dawdle the snail were both sculpted by AI using this Skill.</em>
</p>

- **Dress:** Recolor or tweak any built-in look; **no Blender**, ~10 s preview.
- **Build:** Sculpt an original lead + companion in free Blender 4.2+, with portrait baking and clipping checks.
- **Adopt &amp; Token:** Import existing `.glb` models or craft custom desk tokens from a template (custom tokens register in source).

Click **Outfit → Make your own** to copy the prompt, then `move-in` into `~/.corner-office/figures/` and wear under **Outfit → My creations**—**no restart, no plugin edits, and auto-updates never overwrite your packs**. [DIY guide](docs/make-your-bot.md#english) · [Skill](skills/corner-office-figure/SKILL.md)

---

Adapted from [Oil Office](https://github.com/oil-oil/oil-orca-office) · [MIT](LICENSE) · [Credits](NOTICE.md) · Independent community project with no endorsement from Orca or third-party providers; trademarks belong to their owners.
