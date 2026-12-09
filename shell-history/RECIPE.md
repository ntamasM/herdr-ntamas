# Shell history

Two Warp-style history modes for the PowerShell prompt, from a shell hook (`shell/history.ps1`, dot-sourced from `$PROFILE`). It isn't a Herdr mod: it works in any terminal.

## Next-command prediction

As you type, the rest of the latest command in your history that starts with what you typed shows as dim ghost text after the cursor. Right arrow (or End) at the end of the line accepts it.

This is PSReadLine's own history predictor (`-PredictionSource History -PredictionViewStyle InlineView`, ghost color `ESC[38;5;242m`), which needs PSReadLine 2.1 or newer. PowerShell 7 already has it. Windows PowerShell 5.1 ships 2.0.0, so when the hook loads and finds no PSReadLine 2.1+ installed, it installs the latest one for the current user in a hidden PowerShell and prints one dim line saying so. Predictions start in the next new tab:

```powershell
# what the hidden PowerShell runs (TLS 1.2, then the NuGet provider if missing)
Install-Module PSReadLine -Scope CurrentUser -Force -SkipPublisherCheck -AllowClobber
```

It tries at most once a week (the stamp is `shell-history-install.log` next to the history file, which also gets the output). Set `SHELL_HISTORY_NO_INSTALL=1` to turn this off.

## History list on Up arrow

Up arrow on a one-line command opens your history right under the prompt:

1. A title row: `HISTORY` (with `matching "<text>"` while filtering) and the position, e.g. `12/1475`, on the right.
2. Up to 10 rows (fewer in a short terminal): `>_`, the command (first word bold, multi-line commands joined with `¶`, cut with `...`), and how long ago it ran on the right (`just now`, `5 minutes ago`, `3 months ago`). Each command shows once, where it was last run, oldest at the top, newest at the bottom. The selected row has a gray background.
3. A dim hint: `↑↓ navigate · enter run · tab edit · esc dismiss` (`up/down` when the console isn't UTF-8, as in Windows PowerShell 5.1).

What you had typed filters the list: commands that start with it, or, if none does, commands that contain it.

- It opens on the newest match, and the prompt previews the selected command.
- ↑ ↓ PgUp PgDn move. Typing narrows the filter, and Backspace widens it (or closes the list when the filter is empty).
- Enter runs the command. Tab or → puts it in the prompt to edit. Esc or Ctrl+C puts back what you had typed.
- In a multi-line command, Up keeps its usual job (previous history).

When the prompt is near the bottom of the screen, the list scrolls the screen up to make room and tells PSReadLine where the prompt now is (its private `_initialY`), so the prompt keeps redrawing in the right place.

## Times

PSReadLine's history file has no times, so the hook keeps its own log, `shell-history.tsv`, next to that file (`(Get-PSReadLineOption).HistorySavePath`). Each line is `<unix seconds>\t<command>`, with `\` `\t` `\n` escaped. An Enter key handler writes it when a command runs, then calls whatever Enter did before (`AcceptLine` by default). A command that isn't finished yet, where Enter only adds a line, isn't logged. `AddToHistoryHandler` isn't used, because PSReadLine also calls it for every line it loads from the history file at startup. Commands from before the hook was loaded show no time.

## Built from

- `shell/history.ps1`: `Set-PSReadLineKeyHandler` for UpArrow and Enter, drawing with VT escapes through `[Console]::Write`, and keys read with `[Console]::ReadKey`. Commands come from `[PSConsoleReadLine]::GetHistoryItems()`.
- Not done yet: zsh (it would use `POSTDISPLAY` + `region_highlight` for both modes).
