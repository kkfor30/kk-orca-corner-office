<h1 align="center"><img src="docs/images/bay.svg" width="100%" alt="Corner Office"></h1>

<p align="center"><strong>See who's busy and who needs an answer in your Orca sidebar.</strong><br>
Bots and helpers share a seaside office. Select a teammate to check progress.</p>

<p align="center"><a href="README.md">简体中文</a> · <a href="#install">Install</a> · <a href="docs/figures.md">Figures</a> · <a href="#updates-and-migration">Updates</a></p>

Open **Orca Desktop 1.4.315+**. [Check Git access](#from-github), then copy the full command into a terminal.

```sh
orca plugin install kkfor30/kk-orca-corner-office
```

Red `approval_required` text means [review is pending](#approve-and-open). You can also [install from a folder](#from-a-local-folder). Already using a folder? [Check migration](#updates-and-migration) first.

![A daytime office with 12 sample bots on two floors. Four are working and QA needs a decision.](docs/images/office-en.webp)

<details>
<summary>Two more views · Harbour lights and Simple view</summary>

After dark, the desks and lighthouse light up. Click the clock to take in the whole bay.

![The office, hillside homes and lighthouse at night](assets/store/night.webp)

Simple view keeps your team, helpers and pending requests visible on devices without 3D rendering.

![Simple view groups teammates by floor and shows their status](assets/store/simple.webp)

</details>

## Install

Open a workspace in **Orca Desktop 1.4.315 or later**. In a terminal on the computer running Orca, try `orca --version`. PowerShell works on Windows. Choose one installation method. Both work without a build.

### From GitHub

This repository is private. Your account needs read access to [the repository](https://github.com/kkfor30/kk-orca-corner-office). **Git on the computer running Orca must be able to fetch it without prompting**, even if you're already signed in through a browser. Check access with

```sh
git ls-remote https://github.com/kkfor30/kk-orca-corner-office.git refs/tags/v1.22.0
```

Look for a hash and `refs/tags/v1.22.0`. If Git keeps asking you to sign in, configure a Git credential manager, or sign in to GitHub CLI with the right account and run `gh auth setup-git`. Keep tokens out of URLs.

The command at the top installs the latest version tag directly from the repository. To select this version explicitly, run `orca plugin install kkfor30/kk-orca-corner-office --ref v1.22.0` instead.

### From a local folder

Extract a complete, trusted copy. Open a terminal in the folder containing `orca-plugin.json`. Run the first command to check the manifest, then the second if validation passes.

```sh
orca plugin validate .
orca plugin install .
```

Keep the folder for updates. No GitHub sign-in is needed for this method. A downloaded copy installed from disk counts as a folder install.

### Approve and open

1. **Read the red text.** On first install, `approval_required` means Orca is waiting for your decision. Nothing has been installed yet. For other errors, see [Troubleshooting](#troubleshooting).
2. **Check the source.** Review the repository or folder path, version, plugin key and access requested. Corner Office runs code on your computer. If you trust it, copy **the entire final command containing `--approve` from your own terminal**, paste it and press Enter. The fingerprint is specific to those files, version and permissions.
3. **Check the version.** Run `orca plugin list`. Find the matching key below and look for **1.22.0** and `running` or `idle`. A restart is usually unnecessary.
4. **Open the office.** Select **Corner Office** in Orca's right sidebar or use the matching command below. Both sources use the same name and icon.

**GitHub**

```sh
orca plugin open kkfor30.kk-corner-office
```

**Local folder**

```sh
orca plugin open local.kk-corner-office
```

## First visit

- **No bots yet?** Choose **See a busy office** to meet eight sample bots. The demo saves no settings and sends no messages. Leave at any time or create your first bot in Orca to end it automatically.
- **Already have bots?** Bubbles mark work in progress. Orange nameplates flag requests for you. Select **Review** to see them by bot. Click a name or portrait in a request to open the bot's card. The clock switches between the office and the bay.
- **Arrange the team.** Only this computer is enabled initially. Under **Roster → Seating**, you can shuffle seats and undo once. After pairing computers in Orca, enable each one under **Seats & PCs**. Mix teams or assign several computers to the same floor. The office always has two floors.

### Give a bot its own look

<img src="docs/images/figures/maker-drizzle.webp" width="23%" alt="Drizzle and Sprout"> <img src="docs/images/figures/maker-dawdle.webp" width="23%" alt="Dawdle and Dash"> <img src="docs/images/figures/wild-orca.webp" width="23%" alt="An orca and a jellyfish"> <img src="docs/images/figures/wild-breeze.webp" width="23%" alt="A bay animal and its cloud companion">

Select a bot, then **Outfit**. The [figure guide](docs/figures.md) shows 24 figures with helpers and 19 specialist outfits. A specialist outfit changes the look and keeps the bot's helper and summoning action.

For an original pair, choose **Outfit → Make your own** in 3D view. Fill in **Appearance** and **Personality**, then choose **Copy for my AI**. Paste the prompt into an AI tool that can view pictures and run commands. Review the previews before you let it install the pack. Choose the result under **Outfit → My creations** without reinstalling the plugin. If your AI cannot access this private repository, point it to the [tools](skills/corner-office-figure/SKILL.md) in your local source copy. [Full guide](docs/make-your-bot.md#english)

## Updates and migration

**Already installed from a folder?** Run `orca plugin list` to confirm the key. Orca treats the two sources as separate plugins. Preferences and approvals do not transfer automatically. Note your seating and outfit choices and back up personal settings and figure packs first.

- **Stay with a folder.** Run `orca plugin install .` from the new folder, checking the existing key and new path. If you replaced the files in the original folder, use `orca plugin update local.kk-corner-office`. The update command reads the recorded folder, even when a newer copy is elsewhere.
- **Switch to GitHub.** Run `orca plugin disable local.kk-corner-office` to keep the old data. Install from GitHub and check the new key. To roll back, run `orca plugin disable kkfor30.kk-corner-office` and then `orca plugin enable local.kk-corner-office`.
- **Update a GitHub install.** Run `orca plugin update kkfor30.kk-corner-office`. A tag install follows the newest version tag. Review any new permission request before approving it.

**Use `disable` to keep saved data.** Uninstalling deletes the selected plugin's files, approval and saved data. Orca also tries to clear the panel's browser storage. Once you have a backup, check the key and use only the matching command.

- GitHub　`orca plugin uninstall kkfor30.kk-corner-office`
- Local folder　`orca plugin uninstall local.kk-corner-office`

## Access and data

- **Local code.** The manifest declares `trusted-worker` and `storage:own`. The worker can run local code with your user privileges. It uses the Orca CLI to read members, activity and pending requests on enabled computers. Review the source as you would for a desktop application.
- **Opening details.** Request details can include comments and local image attachments. When you open a bottle with a reply, the plugin reads recent messages in that conversation to find the matching reply.
- **Real actions.** Gathering the team sends no messages. Answering requests, assigning work and sending bottles affect real conversations. **Open in browser** pairs an interactive browser on this computer. A local background process can take over while the plugin sleeps.
- **Collaboration.** **Show questions & handoffs** is off by default. When enabled, it queries the local collaboration database for participants, related IDs, times and status. Its query excludes message bodies. This feature requires a Node.js 22.16+ runtime with SQLite support.
- **Personal figures.** The copied prompt contains the bot's name and the two fields you entered. You decide where to send it. The plugin reads packs from `~/.corner-office/figures/` without writing to it. Both installation methods can see the same packs under the same OS account.

<details>
<summary>Optional settings · Fixed outfits, protected members and local preview</summary>

In a separate source copy, duplicate [tide.config.example.json](tide.config.example.json) as `tide.config.json`. Assign a figure by bot name or replace `bot` with a stable `id`.

```json
{
  "members": [{ "bot": "My first bot", "figure": "wild-orca" }]
}
```

To protect members, configure them before the first install. Replace `my-server` with the paired computer's environment name in Orca and `sample-id` with the actual bot ID. Protected requests show counts only. Open the details on the original computer. Keep personal settings and builds containing them private.

```json
{
  "computers": [
    { "env": "local", "name": "Desk", "label": "Desk" },
    { "env": "my-server", "name": "Lab", "label": "Lab" }
  ],
  "privateMembers": [{ "id": "sample-id", "computer": "Lab" }]
}
```

Source tools require Node.js 22+ and npm. To include custom defaults, run `npm run build`, then `orca plugin install ./dist/plugin`. For tests, run `npm ci --ignore-scripts --no-audit --no-fund` before `npm test`. See the [pack format](docs/figure-format.md).

Run `npm start` and visit `http://127.0.0.1:8933/` for a read-only preview of local Orca activity. Stop with Ctrl+C. If the port is busy, use `$env:PORT=8934; npm start` in PowerShell or `PORT=8934 npm start` on macOS or Linux and visit `http://127.0.0.1:8934/`.

</details>

## Troubleshooting

- **Command not found** — Check the desktop installation and confirm that the Orca CLI is on PATH. Reopen the terminal. If the plugin cannot find the command, set `orca` in your personal configuration to its absolute path.
- **`git_auth_failed` or repository not found** — Check repository access and Git credentials on the Orca host. A trusted complete folder is another option.
- **`approval_stale`** — Rerun the original command without approval. Review the fresh prompt and use its complete command.
- **No sidebar** — Open a workspace and run `orca plugin list`. For `disabled`, replace `open` with `enable` in the matching command and follow the prompt. For `pending`, finish approval.
- **No 3D view** — 3D needs WebGL 2 and hardware rendering. Supported integrated graphics work. Simple view opens automatically if 3D is unavailable.

## License and credits

Corner Office builds on [oil-oil/oil-orca-office](https://github.com/oil-oil/oil-orca-office) and retains its copyright and [MIT License](LICENSE). New code and original animal figures also use MIT. Copyright (c) 2026 kkfor30. See [NOTICE](NOTICE.md) for third-party libraries, assets and specialist credits.

The seven engine companions pay tribute to their respective AI tools. This project is independent of Orca and the companies behind those tools and has no endorsement from them. Names and trademarks belong to their respective owners.
