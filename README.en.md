<p align="center">
  <img src="assets/readme/hero-en.svg" width="100%" alt="Corner Office v1.24.1 · Interactive 3D headquarters for Orca bots · Track progress · Approve in place · Dispatch tasks">
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong> · <a href="https://onorca.dev/plugins/kkfor30/kk-orca-corner-office">Orca Community Plugins</a> · <a href="https://kkfor30.github.io/kk-orca-corner-office/">Try online (no install)</a> · <a href="docs/guide.md">User guide</a> · <a href="docs/figures.md">Figure catalog</a>
</p>

**v1.24.1 demo · 51 seconds** — Follow a sample team across floors, from desk chats, bottled messages and approvals to the figure gallery, theme changes, cabin visits, a holiday sleigh, fireworks and an orca leap.

https://github.com/user-attachments/assets/2df33838-04f2-4266-952b-ff5a42d266a3

<a href="assets/store/cover.webp"><img src="assets/store/cover.webp" width="100%" alt="Track bots and pending reviews on two computers, one floor each, at sunset."></a>

> Put your Orca bots and background helpers into one live 3D seaside office—each paired computer gets a floor, so you can track everyone, unblock approvals, and send tasks straight to chat without tab-hunting.

## Install (Orca Community Plugins)

Listed on **[Orca Community Plugins](https://onorca.dev/plugins/kkfor30/kk-orca-corner-office)**: search **Corner Office** in Plugins on Orca Desktop `1.4.315+` for one-click install and automatic updates, then open it in the right sidebar.

```sh
orca plugin install kkfor30/kk-orca-corner-office   # CLI install
orca plugin update kkfor30.kk-corner-office         # Manual update
```

## Interact with your bots directly

Click a bot to read a reply and ask a follow-up at its desk. Right-click to change its outfit, send a bottle or open the original chat. Only you can submit a task, message or approval. Handoff envelopes show status without displaying message bodies.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/gather-teamwork.webp"><img src="assets/store/gather-teamwork.webp" width="100%" alt="Follow a handoff between floors, gather idle bots in the lobby and send a task."></a><br>
      <strong>Handoffs &amp; lobby dispatch</strong><br>
      Watch envelopes fly across floors, gather idle bots, and send the next task straight to chat.
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/member-bottle.webp"><img src="assets/store/member-bottle.webp" width="100%" alt="An expanded desk conversation with a reply and a follow-up."></a><br>
      <strong>Desk conversations and reviews</strong><br>
      Read replies and follow up at a desk. Unread updates appear when you close the chat. Open Review to answer pending requests.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/boss-perks.webp"><img src="assets/store/boss-perks.webp" width="100%" alt="Explore six perks and celebrate with a breaching whale and a shower of gold."></a><br>
      <strong>Six boss perks</strong><br>
      Spot desks with the periscope, celebrate launches with a breaching whale &amp; gold rain, or call gull delivery.
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/outfit-workers.webp"><img src="assets/store/outfit-workers.webp" width="100%" alt="Separate looks for the main bot and its workers."></a><br>
      <strong>Outfits for bots and workers</strong><br>
      Choose from 39 built-in bot looks. Match workers by engine or set an override for one bot.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/showcase-stand.webp"><img src="assets/store/showcase-stand.webp" width="100%" alt="The figure gallery with a signature move and four work states."></a><br>
      <strong>3D figure gallery</strong><br>
      Rotate a figure and preview its signature move, work, dispatch, review and celebration. Apply a look or undo the last change.
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/festival-theme.webp"><img src="assets/store/festival-theme.webp" width="100%" alt="Replay the sleigh ride or switch to Simple view in Theme."></a><br>
      <strong>Holiday shows &amp; 2D mode</strong><br>
      Change the time of day, replay holiday shows or review requests in Simple view.
    </td>
  </tr>
</table>

## 39 bot looks and 24 worker standees

<a href="assets/readme/cast-wall.webp"><img src="assets/readme/cast-wall.webp" width="100%" alt="39 bot looks, ten model pets and ten tokens"></a>

Choose from **15 Bay originals, 14 Job roles and 10 AI heroines** or import your own bot. Workers have **10 Model pets and 14 Bay pals**, plus ten optional tokens. Workers take a nearby seat first. Standees appear at handoff or when seats run out. [Full catalog →](docs/figures.md)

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
