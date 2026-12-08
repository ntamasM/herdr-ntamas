# herdr-ntamas

Mods and layouts for the [Herdr](https://herdr.dev) desktop app. Each top-level folder is one entry, laid out like the app home (`~/.config/herdr-app`) and installable on its own.

| Entry | Type | What it does |
|---|---|---|
| [`path-picker`](path-picker/) | mod | A Warp-style folder dropdown for a terminal: search, browse, and `cd` with one click or key. |
| [`ntamas-layout`](ntamas-layout/) | layout + mods | Herdr's default layout where panels can be moved: drag Spaces, Agents and Files & Changes to the sidebar, left/right of the terminals or under them, and the sidebar to either side (`Ctrl+Shift+A`, or the layout button in a pane header). The Files / Changes buttons move with their panel. Each pane header also gets a folder chip that opens `path-picker`. |

Built and tested on Herdr 0.1.20 / herdr-core 0.1.23, Windows 11. The code also covers macOS/Linux and remote machines (POSIX shells), but those paths are untested.

## Install

Ask the agent in your Herdr window:

> Read `~/.config/herdr-app/AGENTS.md`, then add this mod: https://github.com/ntamasM/herdr-ntamas/tree/main/path-picker

Or by hand, from a clone of this repo:

```sh
# the mod
cp -R path-picker/mods/path-picker ~/.config/herdr-app/mods/
herdr-app check ~/.config/herdr-app/mods/path-picker
# the layout (needs path-picker)
cp -R ntamas-layout/mods/ntamas-pane ntamas-layout/mods/ntamas-tabs ntamas-layout/mods/panel-arrange ~/.config/herdr-app/mods/
cp ntamas-layout/layouts/ntamas.json ~/.config/herdr-app/layouts/
herdr-app do layout.switch '{"name":"ntamas"}'
```

For Warp-like folder changes in PowerShell (no command flashes on screen), add this to your `$PROFILE` and open a new tab:

```powershell
$hp = Join-Path $HOME '.config\herdr-app\mods\path-picker\shell\herdr-cd.ps1'
if (Test-Path $hp) { . $hp }
```

It binds `Ctrl+Alt+Shift+F12` (PSReadLine) and does nothing outside Herdr. Without it the picker still works by typing a line that erases itself.

Then merge `path-picker/keys.json` (`ctrl-shift-d` opens the picker) and `ntamas-layout/keys.json` (`ctrl-shift-a` arranges panels) into your `keys.json`. `ctrl-shift-l` switches back to your previous layout, and deleting the copied files removes everything.

**What the mods do on your machine:** `path-picker` lists folders by running `cmd /c dir` (Windows) or `sh -c ls` (elsewhere, also on remote machines through herdr-core) and changes the terminal's folder through the PowerShell hook (a small file in the app home + a key chord) or by typing a `cd` line with `hc send`. No network access.

## Development

```powershell
powershell -ExecutionPolicy Bypass -File scripts/dev-link.ps1 -Watch   # copy entries into the app home on every save
node --test tests/paths.test.mjs tests/arrange.test.mjs               # unit tests for pure helpers
herdr-app check $HOME/.config/herdr-app/mods/path-picker               # Herdr's own check, after each change
```

Herdr's hot reload does not follow junctions or symlinks, so the dev script copies files (and only ever touches folders it created, marked with `.herdr-ntamas`). Layouts are only replaced when the repo's copy changed, so an arrangement you made in the app survives syncs. `herdr-app shot` saves a screenshot of the window for checking UI changes.

## License

MIT. Icons in `path-picker/mods/path-picker/icons/` are from [Lucide](https://lucide.dev) (ISC), see the license file there.
