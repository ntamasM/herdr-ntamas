# herdr-ntamas

Mods and layouts for the [Herdr](https://herdr.dev) desktop app. Each top-level folder is one entry, laid out like the app home (`~/.config/herdr-app`) and installable on its own.

| Entry | Type | What it does |
|---|---|---|
| [`path-picker`](path-picker/) | mod | A Warp-style folder dropdown for a terminal: search, browse, and `cd` with one click or key. |
| [`ntamas-layout`](ntamas-layout/) | layout + mods | Herdr's default layout where panels can be moved: drag Spaces, Agents, Files and Changes (each on its own) to the sidebar, left/right of the terminals or under them, and the sidebar to either side (`Ctrl+Shift+A`, or the layout button in a pane header). Files and Changes collapse from their own title row (Changes with `git-sync`'s Pull / Push bar), and a tab's right-click menu can move it to another space (`tab-mover`). Each pane header also gets a folder chip that opens `path-picker`. |
| [`tab-mover`](tab-mover/) | mod | Move a tab to another space with its programs still running: **Move tab to space…** in the palette, or **Move to ‹space›** in a tab's right-click menu (with `ntamas-layout`). |
| [`git-sync`](git-sync/) | mod | Pull / Push / Sync / Publish for the focused terminal's repo, shown only when there's something to do: **Git: pull / push / sync…** in the palette, and as a bar in the Changes panel (with `ntamas-layout`). |
| [`space-groups`](space-groups/) | mod | Groups in the Spaces list: named, colored, foldable sections. Make one with the folder button by "Spaces" or a space's right-click menu; drag spaces onto a group's header; double-click or right-click a header to rename, recolor, reorder or delete it. Drawn by `ntamas-side`, the ntamas layout's sidebar, so it needs `ntamas-layout`. |
| [`shell-history`](shell-history/) | shell hook | Warp-style history for the PowerShell prompt: ghost-text prediction of the next command (PSReadLine 2.1+), and Up arrow opens a list of past commands under the prompt with how long ago each ran. Type to filter, Enter runs, Tab edits. |

Built and tested on Herdr 0.1.20 / herdr-core 0.1.23, Windows 11. The code also covers macOS/Linux and remote machines (POSIX shells), but those paths are untested.

## Install

Ask the agent in your Herdr window:

> Read `~/.config/herdr-app/AGENTS.md`, then add this mod: https://github.com/ntamasM/herdr-ntamas/tree/main/path-picker

Or by hand, from a clone of this repo:

```sh
# the mod
cp -R path-picker/mods/path-picker ~/.config/herdr-app/mods/
herdr-app check ~/.config/herdr-app/mods/path-picker
# standalone mods
cp -R tab-mover/mods/tab-mover git-sync/mods/git-sync ~/.config/herdr-app/mods/
# the layout (needs path-picker, space-groups and tab-mover)
cp -R space-groups/mods/space-groups ntamas-layout/mods/ntamas-side ntamas-layout/mods/ntamas-menu ntamas-layout/mods/ntamas-pane ntamas-layout/mods/ntamas-tabs ntamas-layout/mods/panel-arrange ntamas-layout/mods/files-panel ntamas-layout/mods/changes-panel ~/.config/herdr-app/mods/
cp ntamas-layout/layouts/ntamas.json ~/.config/herdr-app/layouts/
herdr-app do layout.switch '{"name":"ntamas"}'
```

For Warp-like folder changes (no command flashes on screen) in PowerShell, add this to your `$PROFILE` and open a new tab:

```powershell
$hp = Join-Path $HOME '.config\herdr-app\mods\path-picker\shell\herdr-cd.ps1'
if (Test-Path $hp) { . $hp }
```

For zsh (the macOS default), add this to `~/.zshrc` (after your prompt theme) and open a new tab:

```zsh
hp=~/.config/herdr-app/mods/path-picker/shell/herdr-cd.zsh
[[ -r $hp ]] && source $hp; unset hp
```

Both bind `Ctrl+Alt+Shift+F12` (a PSReadLine handler, a ZLE widget) and do nothing outside Herdr. Without them the picker still works by typing a line that erases itself.

For `shell-history`, copy `shell-history/shell` to `~/.config/herdr-app/shell/shell-history` and add this to your `$PROFILE`:

```powershell
$hh = Join-Path $HOME '.config\herdr-app\shell\shell-history\history.ps1'
if (Test-Path $hh) { . $hh }
```

Ghost-text prediction needs PSReadLine 2.1+. PowerShell 7 already has it. On Windows PowerShell 5.1, which ships 2.0.0, the hook installs the latest PSReadLine for your user in the background the first time it loads (set `SHELL_HISTORY_NO_INSTALL=1` to skip that).

Then merge `path-picker/keys.json` (`ctrl-shift-d` opens the picker) and `ntamas-layout/keys.json` (`ctrl-shift-a` arranges panels) into your `keys.json`. `ctrl-shift-l` switches back to your previous layout, and deleting the copied files removes everything.

**What the mods do on your machine:** `path-picker` lists folders by running `cmd /c dir` (Windows) or `sh -c ls` (elsewhere, also on remote machines through herdr-core) and changes the terminal's folder through the PowerShell or zsh hook (a small file in the app home + a key chord) or by typing a `cd` line with `hc send`. No network access, except `shell-history`'s one-time `Install-Module PSReadLine` from the PowerShell Gallery on Windows PowerShell 5.1.

## Development

```powershell
powershell -ExecutionPolicy Bypass -File scripts/dev-link.ps1 -Watch   # copy entries into the app home on every save
node --test tests/paths.test.mjs tests/arrange.test.mjs tests/sync.test.mjs tests/groups.test.mjs  # unit tests for pure helpers
herdr-app check $HOME/.config/herdr-app/mods/path-picker               # Herdr's own check, after each change
```

`files-panel`, `changes-panel`, `ntamas-tabs`, `ntamas-side` and `ntamas-menu` are patched copies of Herdr's own mods, generated by `node scripts/make-clones.mjs` from the shipped ones in the app home; run it again after a Herdr update (it stops if a patch no longer fits).

Herdr's hot reload does not follow junctions or symlinks, so the dev script copies files (and only ever touches folders it created, marked with `.herdr-ntamas`). Layouts are only replaced when the repo's copy changed, so an arrangement you made in the app survives syncs. `herdr-app shot` saves a screenshot of the window for checking UI changes.

## License

MIT. Icons in `path-picker/mods/path-picker/icons/` are from [Lucide](https://lucide.dev) (ISC), see the license file there.
