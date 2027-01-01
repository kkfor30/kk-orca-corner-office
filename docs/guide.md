# Your first day in the bay

[Install from the home page](../README.en.md) · [简体中文](guide.zh-CN.md)

No bots yet? Choose **See a busy office** to meet eight sample teammates. The demo sends no messages and saves no settings. Leave whenever you like, or create your first bot to end it automatically.

## Who’s busy? Who needs me?

Check the speech bubbles and floor boards. Turn on **Show questions & handoffs** in the seating section of **Roster** to see participants, timing and status from message headers. The setting is off by default. When enabled, the plugin reads recent headers for eligible roster members from this computer’s Orca database in read-only mode. It reads no subjects, message text or attachments and does not read message headers from linked computers. Two bots can meet face to face. Local group chats and Runs with multiple recognized speakers can gather around a table. Press **Esc** to dismiss the scene without interrupting the chat.

Open **Review** at the top right and expand a teammate’s question. Pick an answer, add a note if you like, then press **Confirm**. Click the portrait or name to see the bot’s card first.

<p align="center"><img src="images/office-en.webp" width="328" alt="The sidebar with holidays off, showing work, handoffs and a pending question"></p>

## Find someone for the next task

Choose **Perks → Gather** to call idle teammates to the lobby. The list shows how long each has been free. Click **Assign** next to a name, type the task and press **Send**.

<p align="center"><img src="images/assign-en.webp" width="420" alt="A draft assignment for Copy in the Gather list"></p>

Gathering sends nothing. Assignments, review replies and bottles go to real chats. To see a handoff and a meeting without sending anything, choose **Teamwork** at the bottom left. The demo needs three eligible bots. If you see a lower count, try again when more teammates are available.

## Continue a conversation at a desk

In the desktop plugin, click a bot that accepts messages. Click the arrow or press **Enter** to send your message. Press **Shift + Enter** for a new line. A wide panel previews replies. In a narrow panel, choose **Expand** to read the thread. An unread update at the bottom takes you back to the conversation. If a reply cannot be matched to your turn, open the original chat.

The desk and bottle share a draft for the same recipient. If the draft or home chat changes, review it before sending. If delivery is uncertain, check the original chat. While you check, different text in another window is unsaved and will be lost if you close that window or switch views. Use “Checked chat, write a new message” when available to continue editing or start a different message. Do not resend the original. In Simple view, open the bottom notification to read a full desk reply. If the reply cannot be verified, retry or check the original chat before marking it read.

## Choose separate looks for bots and workers

- **Main Bot**. Right-click the bot, press **Shift + F10** while it has focus, or use the **⋯** menu at its desk, then choose **Outfit**. Pick from 39 Bay originals, Job roles and AI heroines or [make your own](make-your-bot.md#english). Previewing a signature move sends nothing.
- **Worker**. Switch tabs in **Outfit** to match workers by engine or choose from 10 Model pets, 14 Bay pals and 10 Tokens. Workers take a nearby seat first. Their markers appear at handoff or when seats run out.
- **Global default**. Set a default in **Theme → Worker**. A bot’s own override takes priority. Choose **Auto by engine** to match workers by engine, or **Use global default** to remove the override. Choose **Undo** to revert a change.

Open **Figures** at the bottom left for the same two tabs. All 49 figures can preview a signature move, work, dispatch, review and celebration.

<p align="center">
  <img src="images/outfit-en.webp" width="306" alt="Main Bot and Worker tabs in Outfit">
  <img src="images/theme-en.webp" width="306" alt="Holiday and Worker settings in Theme">
</p>

## Put on a show

Choose **Theme → Holiday → Xmas → Watch the aurora sleigh**. Pick **Off** to go back to the everyday bay. To find someone waiting on a decision, try **Perks → Periscope**.

## Change the rendering mode

Click the sync or performance indicator at the bottom right of the 3D view and choose a mode in **Performance**.

- **Live** draws at up to 60 FPS while visible. It pauses when the view is hidden or collapsed.
- **Auto** draws at up to 60 FPS. After 9 seconds idle it drops to 30 FPS. After 30 seconds it finishes the current action and pauses drawing.
- **Eco** draws at up to 30 FPS during interaction. After 4 seconds idle it finishes the current action and pauses drawing.
- **Still** redraws when the state changes and can play a prop’s animation when clicked.

Choose **Theme → Simple view** to see teammates, helpers and pending questions in 2D.

## Updates

**How do updates work?** For a direct GitHub install, use `orca plugin update kkfor30.kk-corner-office` to follow the latest tag. Local updates only reread the original folder. Plugins from the plugin center check for updates automatically by default. New permissions need review.
