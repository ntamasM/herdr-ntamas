# Path picker

A Warp-style folder dropdown for a terminal pane. It opens under the pointer, lists the folders next to the terminal's current folder, and changes folder with one click or key.

## What you see

A 380 × 380 popup:
1. A small dim line with a folder icon, the folder being listed (`~` for home), and a hint on the right: `Enter: cd · Ctrl+Enter: new tab` for a shell, `Enter: new tab here` when the pane runs an agent.
2. A search field with an accent border ("Search directories…").
3. A scrolling list: `.. (Parent Directory)` with an up arrow first (hidden while filtering, absent at a drive or `/` root), then the folders, natural-sorted case-insensitively, dot-folders last. The selected row has an accent tint. Each row has a `›` button on the right.

## How it behaves

- Typing filters the folders: prefix matches first, then substring, then letters in order.
- ↑/↓ move the selection. Enter or a click on a row chooses it.
- Choosing in a shell pane changes its folder without typing anything, like Warp, when a shell hook is loaded: PowerShell (`mods/path-picker/shell/herdr-cd.ps1`, dot-sourced from `$PROFILE`) or zsh (`mods/path-picker/shell/herdr-cd.zsh`, sourced from `~/.zshrc`). The hook binds `Ctrl+Alt+Shift+F12` (PSReadLine key handler; in zsh a ZLE widget on `ESC[24;8~` in the emacs, viins and vicmd keymaps) and writes `~/.config/herdr-app/.path-picker-shell-<terminal>` so the mod knows it is there. The mod writes the folder to `.path-picker-cd-<terminal>` and sends the chord with `terminal.send_key`; the handler runs `Set-Location` (zsh: `cd`, then the `precmd` hooks so prompt themes update), empties the file and redraws the prompt with `InvokePrompt()` (zsh: `zle reset-prompt`), keeping anything already typed. Nothing is echoed or added to history.
- Without the hook (other shells, other machines) it falls back to typing a self-erasing line with `hc send` (PowerShell `Set-Location -LiteralPath '…' -ea Stop`, POSIX `cd -- '…'`, then `ESC[nF ESC[0J` over the rows the prompt + line took). That line shows for a moment before it erases itself. cmd gets a plain `cd /d "…"`. In an agent pane, or with Ctrl+Enter, it opens a new tab in that folder in the same space (`tab.new {folder, space}`), so nothing is typed into the agent.
- → or the `›` button lists the inside of the selected folder without leaving; ← or Backspace with an empty filter goes up and keeps the folder you came from selected.
- Esc closes it.

## Built from

- `mods/path-picker/mod.json`: `place: none`, an `overlay` spec (popup at pointer, 380 × 380), and a command-palette entry "Change folder…" (`mod.open`).
- `main.js`: the target pane is `props().pane` or the focused pane; its machine is the space whose tabs contain the pane's tab. Folders are listed with `exec("cmd", ["/d","/c","chcp 65001>nul & dir /b /ad-h"], {cwd})` locally on Windows, and `exec("sh", ["-c","ls -1Ap | sed -n 's#/$##p'"], {cwd, on: machine})` elsewhere. Running from `cwd` means paths are never quoted into a command line.
- `paths.js`: pure helpers (Windows/UNC/POSIX parent, join, `~`, the shell's `cd` line, sort, filter), tested in `tests/paths.test.mjs`.
- `keys.json`: `ctrl-shift-d` → `mod.open:path-picker`.
- Lucide icons: folder, arrow-up, chevron-right, search, git-branch.
