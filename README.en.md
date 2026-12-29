<p align="center">
  <img src="docs/images/harbor.webp" width="100%" alt="Corner Office: a 3D coastal office plugin for Orca shown in the Christmas sunset theme">
</p>

<p align="center"><a href="README.md">简体中文</a> · English · <a href="docs/guide.md">User guide</a> · <a href="docs/figures.md">Figure gallery</a></p>

<p align="center">
  <a href="https://kkfor30.github.io/kk-orca-corner-office/"><strong>▶ Try the live 3D demo</strong></a><br>
  <sub>No install needed. Runs in your browser with a simulated team.</sub>
</p>

**Corner Office** is a 3D coastal office plugin for [Orca](https://github.com/stablyai/orca) Desktop (`1.4.315+`). When you run multiple Bots and their dispatched helper agents, it puts live work status, task handoffs, and pending decisions into one two-story workspace—so you can see who is busy, who is idle, and who needs your input, then confirm decisions, assign tasks, or send chat messages without leaving the panel. It lives in Orca’s right sidebar, expands to wide view with `⌘⇧X` (`Ctrl+Shift+X`), supports paired multi-PC floors, and includes a non-3D Simple view.

https://github.com/user-attachments/assets/5fe251d0-7291-45c7-8a71-1627cb85b366

*38-second live capture (sample team, Chinese UI, Halloween at sunset): shows active desks and handoff cues, confirming an item in **Review** to send the reply back to chat, and triggering the Halloween ghost-ship show. The banner above shows Christmas at sunset; both scenes can be selected in **Theme**.*

## Install

```sh
orca plugin install kkfor30/kk-orca-corner-office
```

Requires Orca Desktop `1.4.315+`. Follow the terminal prompt to approve access on first install, then open **Corner Office** in Orca’s right sidebar.

### Manual update (GitHub installs only)

Only needed later when upgrading an existing GitHub install—first-time installs do not need to run this:

```sh
orca plugin update kkfor30.kk-corner-office
```

## Live status, handoffs & reviews

<p align="center">
  <img src="docs/images/board-workflow-en.webp" width="100%" alt="Corner Office workflow: live status and handoffs, chart-table collaboration, and in-panel review decisions">
</p>

- **Live floor overview**: Floor screens, desk bubbles, and the handoff counter track active tasks, pending reviews, and dispatched helper counts in real time. With paired PCs in Orca, open **Roster → Seats & PCs** to mix teams across both floors or split them by computer.
- **Visible handoffs & discussions**: Turn on **Show questions & handoffs** in **Roster** to display handoff notes, links, and chart-table discussions in the office. It reads participants, timestamps, and status only—never message text.
- **In-panel decisions**: Orange nameplates and the top **Review** badge flag pending items. Open a card to read the question, pick an option or add a note, and locate the Bot on the floor; pressing **Confirm** sends the answer straight back to its chat.
- **Quick actions & sample mode**: Click any character to jump to its workspace, switch outfits, or trace helper relationships. Before creating your first Bot, click **See a busy office** to preview 8 sample teammates without sending messages or saving settings. See the [User guide](docs/guide.md) for more details.

## Perks, idle roll call & direct chat

<p align="center">
  <img src="docs/images/board-perks-en.webp" width="100%" alt="Office perks overview: six perks menu, Gather idle list with task dispatch, and Message in a bottle direct chat composer">
</p>

- **Gather idle Bots & assign work**: Open **Perks → Gather** to bring idle teammates to the lobby sorted by idle duration, then click **派一句话** next to a member to assign a task directly (the inline assign and send buttons currently use Chinese labels).
- **Message in a bottle**: Pick any available Bot to send a message directly to its main chat and track delivery, queue, and reply status inside the panel.
- **Quick locate & local animations**: **Periscope** focuses directly on whoever is waiting for your confirmation; **Gull delivery**, **Celebrate**, and **Make waves** play local-only animations in the bay.
- **Explicit send boundary**: Gathering, Periscope, and animations never send chat messages; content goes to a real chat only when you press **Send** (or **发出**).

## 43 built-in figures & custom characters

<p align="center">
  <a href="docs/figures.md"><img src="docs/images/catalog.webp" width="100%" alt="All 43 built-in figures, linked to the full figure gallery"></a>
</p>

<p align="center">
  <img src="docs/images/board-figures-en.webp" width="100%" alt="Outfit panel with partner preview and creator entry, custom AI-made figures live in the office, and paired companion examples">
</p>

- **43 built-in looks**: Includes **24 figures with paired helpers and summoning moves** (13 bay animals, 4 Skill-made examples, and 7 companions paying tribute to AI tools) plus **19 specialist outfits**—browse all of them in the [Figure gallery](docs/figures.md).
- **Outfit panel & 3D showcase**: Click any Bot and open **Outfit** to change its look anytime. Choosing a specialist outfit keeps the Bot’s helper and summoning move; press **Preview** to test the animation without creating a task, or open **Figures** in the bottom left to view all 24 paired models in 360°.
- **Make your own with AI**: Choose **Outfit → Make your own** ([custom figure guide](docs/make-your-bot.md#english)) to describe a character and copy prompts for your AI. Drop the finished pack into `~/.corner-office/figures/` and select it under **My creations** with no rebuild or reinstall needed.

## Lighting, holiday shows & Simple view

<p align="center">
  <img src="docs/images/board-scenes-en.webp" width="100%" alt="Theme settings panel, Christmas aurora sleigh, Halloween ghost ship, everyday night view, and non-3D Simple view">
</p>

- **Daylight & four holiday shows**: Lighting and seasons follow your local clock by default, or switch manually between **Day / Sunset / Night** in **Theme**. Four holiday themes come with playable shows—**Christmas** (aurora sleigh), **Halloween** (ghost ship), **Lunar New Year** (dragon lanterns), and **New Year’s Eve** (countdown fireworks)—and can be turned **Off** anytime.
- **Helper figures & display options**: Choose from 6 handoff-counter helper styles (Boat, Bottle, Lantern, Shell, Sub, Buoy) globally, one per Bot, or per individual Bot, along with Auto/Wide/Square/Tall framing, Compact/All nameplates, bell sound toggle, and instant ZH/EN language switching.
- **Simple view fallback**: Switch to **Simple view** from the top of **Theme**—or let it activate automatically on devices without 3D support—to keep tracking floors, teammates, helpers, and pending reviews in a lightweight list.

---

Based on [Oil Office](https://github.com/oil-oil/oil-orca-office) · [MIT License](LICENSE) · [Credits and third-party assets](NOTICE.md)

Seven companions pay tribute to AI tools. This project is independent of Orca and the companies behind those tools, with no endorsement from them. Names and trademarks belong to their respective owners.
