# ntamas layout

Herdr's default `main` layout with a folder chip in every pane header. Clicking the chip opens the `path-picker` mod for that pane. Panel drag and drop (Spaces, Agents, Files, Changes, terminals) will land here next.

## What you see

The same window as Herdr's default layout. Each pane header shows, left to right: the program icon and name, a folder chip (folder icon + the pane's folder with `~` for home; a faint border when the header is hovered, tooltip "Change folder"), the git branch with a branch icon, then the usual status marks and the split, zoom and close buttons on hover.

## How it behaves

- Clicking the folder chip focuses the pane and opens `path-picker` as a popup at the pointer, with `props: { pane }`.
- Everything else behaves like Herdr's `sheet-pane` header.

## Built from

- `layouts/ntamas.json`: a copy of Herdr 0.1.20's `layouts/main.json` with the pane header's mod changed from `sheet-pane` to `ntamas-pane`. Its options are saved under `settings.json`'s `layouts.ntamas`.
- `mods/ntamas-pane/main.js`: Herdr's `sheet-pane` (same rendering) with a `folderChip()` added, `~` matching made case-insensitive for Windows paths, and the branch shown separately with its own icon. It uses `path-picker`'s icons, so install `path-picker` first.
