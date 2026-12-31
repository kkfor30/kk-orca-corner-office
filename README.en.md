<p align="center">
  <img src="assets/readme/hero-en.svg" width="100%" alt="Corner Office v1.24.2 · Interactive 3D headquarters for Orca bots · Track progress · Approve in place · Dispatch tasks">
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong> · <a href="https://onorca.dev/plugins/kkfor30/kk-orca-corner-office">Orca Community Plugins</a> · <a href="https://kkfor30.github.io/kk-orca-corner-office/">Try online (no install)</a> · <a href="docs/guide.md">User guide</a> · <a href="docs/figures.md">Figure catalog</a>
</p>

**v1.24.1 demo · 51 seconds** — Follow a sample team across floors, from desk chats, bottled messages and approvals to the figure gallery, theme changes, cabin visits, a holiday sleigh, fireworks and an orca leap.

https://github.com/user-attachments/assets/2df33838-04f2-4266-952b-ff5a42d266a3

<a href="assets/store/cover.webp"><img src="assets/store/cover.webp" width="100%" alt="At dusk, bots and helpers work on two device floors beside a lighthouse. The board shows one pending request."></a>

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
      <a href="assets/store/02-team-collab.webp"><img src="assets/store/02-team-collab.webp" width="100%" alt="Three bots meet around a table while two chat at their desks. An envelope arcs between floors near a floating bottle and a roll call list."></a><br>
      <strong>Handoffs &amp; lobby dispatch</strong><br>
      Watch envelopes fly across floors, gather idle bots, and send the next task straight to chat.
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/01-desk-chat-approve.webp"><img src="assets/store/01-desk-chat-approve.webp" width="100%" alt="A desk chat shows a heading, a list and inline code. A gold ring highlights the testing bot beside a release request."></a><br>
      <strong>Desk conversations and reviews</strong><br>
      Read replies and follow up at a desk. Unread updates appear when you close the chat. Open Review to answer pending requests.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/04-perks-whale-knock.webp"><img src="assets/store/04-perks-whale-knock.webp" width="100%" alt="An orca leaps beside the lighthouse as gold falls over the office. An elephant waves at a window above the six boss perks."></a><br>
      <strong>Six boss perks</strong><br>
      Spot desks with the periscope, celebrate launches with a breaching whale &amp; gold rain, or call gull delivery.
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/03-figures-pets.webp"><img src="assets/store/03-figures-pets.webp" width="100%" alt="An orca juggles blue balls above five pose controls. A separate helper picker shows model pets and an orange crab."></a><br>
      <strong>Outfits for bots and workers</strong><br>
      Choose from 39 built-in bot looks. Match workers by engine or set an override for one bot.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/store/06-modes-2d-skill.webp"><img src="assets/store/06-modes-2d-skill.webp" width="100%" alt="The 2D view lists eight members by floor. Beside it are four rendering modes and an elephant made with the included figure skill."></a><br>
      <strong>2D view and figure skill</strong><br>
      Track progress in 2D, switch among four 3D rendering modes, or make a figure with the included skill.
    </td>
    <td width="50%" valign="top">
      <a href="assets/store/05-festivals.webp"><img src="assets/store/05-festivals.webp" width="100%" alt="Fireworks spell 2027 above the bay. Below are a sleigh under the aurora, a pumpkin lighthouse and a Lunar New Year dragon."></a><br>
      <strong>Holiday shows by the bay</strong><br>
      Watch New Year fireworks, a Christmas sleigh, a Halloween pumpkin lighthouse and a Lunar New Year dragon.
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
