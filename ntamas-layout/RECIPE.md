# ntamas layout

Herdr's default `main` layout where the panels can be moved, plus a folder chip in every pane header. Open **Arrange panels** (`Ctrl+Shift+A`, the palette, or the layout button that shows when a pane header is hovered) and drag Spaces, Agents, Files or Changes to another spot (Files and Changes are separate panels, so Files can sit left and Changes under the terminals), or the sidebar to the other side of the window. The real window changes on each drop and Herdr saves it in the layout file.

![ntamas layout](preview.png)

## What you see

- The same window as Herdr's default layout, with the panels wherever you put them.
- Each pane header shows, left to right: the program icon and name, a folder chip (folder icon + the pane's folder, `~` for home; tooltip "Change folder"), the git branch, then the status marks, and on hover: Arrange panels, split right, split down, zoom, close.
- Arrange panels is a 760 × 500 dialog: a title, Reset and Done, and a map of the window. The sidebar column (with a grip and a ⇄ icon in its heading) sits on the side it is on; next to it a Tabs strip, then "Left of terminals", the Terminals box with "Under terminals" below it, and "Right of terminals". Panels are tiles with a grip, an icon and a name. While dragging, the tile under the pointer fades, a label follows the pointer, the target slot gets an accent border and tint, and an accent bar shows where the tile will land.

## How it behaves

- Drag a tile to another slot or position and release: the layout is rewritten at once. Esc while dragging cancels the drag; Esc otherwise closes the dialog.
- Drag the sidebar's heading to the other half of the map to put the sidebar on that side of the window.
- Reset puts everything back where Herdr's default layout has it.
- Files and Changes are separate panels. Each has a chevron at the start of its title row: click it to collapse the panel to that 34 px row, or to open it again. When every panel right of the terminals is collapsed, that side disappears completely and the tab bar shows a button for each (Files, Changes) to open it again, like Herdr's own panel. Left of the terminals, a side with only collapsed panels shrinks to a 44 px rail of icons instead. Herdr's tab-bar Files / Changes buttons are gone, since each panel carries its own. When Files or Changes is at the top of the right dock, its title row (arrow, name, file count or folder) moves up into the tab bar, lined up with the dock, so the panel starts right at the top; closed there, it shrinks to nothing under that title, or the whole side disappears when nothing else there is open. Layouts from the earlier combined Files & Changes panel are upgraded the next time you arrange.
- Panels in the sidebar and the docks share the height; under the terminals each gets its own height (Files and Changes 300, Spaces and Agents 220) and keeps the height you drag it to. Docks start 368 wide.
- Clicking the folder chip opens the `path-picker` mod for that pane.

## Built from

- `layouts/ntamas.json`: Herdr 0.1.20's `layouts/main.json` with the pane header mod changed to `ntamas-pane`, and `main` wrapped in a `center` column (divider 1 px border) so panels can sit under it. Options are saved under `settings.json`'s `layouts.ntamas`.
- `mods/panel-arrange/arrange.js` (pure, tested in `tests/arrange.test.mjs`): `readArrangement(tree)` finds `spaces`, `agents`, `files` and `changes` in `sidebar-lists` (sidebar), `dock-left`, `dock-right` or `center` after `main` (bottom), and whether `sidebar` comes first in `root`. `applyArrangement(tree, arr, closed)` takes the panels out and puts them back in order, sizes them, collapses closed ones (size, min and max 34), turns an all-closed dock into a rail, hides empty docks and an empty `sidebar-lists`, flips the sidebar and swaps `sheet-left-margin` / `sheet-right-margin` so the margin next to the sidebar keeps its id (the tab bar shows it when the sidebar is hidden). `setClosed(tree, unit, closed)` opens or closes one panel. `unitMode` says whether a panel is drawn full, as a strip or as a rail icon.
- `mods/panel-arrange/main.js`: the dialog. Drags use `on_mouse_down` on a tile, `on_window_mouse_move` on the root (pointer, threshold 4 px) and on each zone and tile (hit test against their own bounds; tiles set the insert index by halves), and `on_window_mouse_up`. A drop runs `layout.set {layout: applyArrangement(layout(), next)}`.
- `mods/files-panel/`, `mods/changes-panel/`: Herdr's `files` and `changes` mods with three patches (`chrome.js`): a collapse chevron before the title, the rail icon when `unitMode` is `rail`, and a generated copy of `arrange.js`, since a mod can't import from another mod's folder.
- `mods/ntamas-tabs/`: Herdr's `sheet-tabs` (tab bar) without the Files / Changes buttons and without syncing the old `panel`.
- Changes gets a **Pull / Push / Sync** bar above the commit box, only when there is something to do: `Pull ↓2` when the upstream has new commits, `Push ↑1` when you have commits to send, `Sync ↓2 ↑1` (pull, then push) when both, and `Publish branch` when the branch has no upstream yet. It checks every 10 seconds and fetches in the background every 3 minutes. Pull is `git pull --no-edit --autostash`, so uncommitted work is set aside and put back. Errors (a conflict, a rejected push, no credentials) show in the bar; git never waits for a password there, it fails instead.
- **Move a tab to another space:** right-click the tab and pick **Move to ‹space›**. `tab-mover`'s "Moving tab to …" box shows for about a second; the tab arrives with its programs still running (history, an agent mid-task, everything), keeps its name, and you follow it there. A tab with split panes moves whole. Only spaces on the same machine are offered, and only for tabs with a terminal in them.
- `mods/panel-arrange/lift.js` (copied into `ntamas-tabs`): draws that lifted title, and the tab-bar buttons for a hidden right side (`tuckedUnits`). `liftedUnit(tree)` in `arrange.js` says which panel it is; the panel hides its own row and publishes what the row shows (`shared("ntamas.title.files")` / `...changes`), and the Files back arrow sends a count in `shared("ntamas.back.files")`. The title's width is the dock's width plus the right margin, minus the window buttons.
- Changes' Pull / Push bar is `git-sync`'s `sync.js` (see `git-sync/RECIPE.md`), copied into `changes-panel`.
- `mods/ntamas-side/`: Herdr's `sheet-side` (the sidebar: top, Spaces, Agents, footer) with space groups from `space-groups/` drawn into the Spaces list, its group items in a space's menu, and a New group button by "Spaces". `applyArrangement` switches older layouts from `sheet-side` to it.
- Moving a tab is `tab-mover` (see `tab-mover/RECIPE.md`): `ntamas-menu` lists the Move items from a copy of its `move-tab.js` and opens `tab-mover`'s dialog to do the move.
- `mods/ntamas-menu/`: Herdr's `menu` (right-click menus) with the Move items for tabs. The tab bar opens it for tabs, sized to fit.
- All five are generated by `scripts/make-clones.mjs` from the shipped mods: each patch must find its anchor exactly once, so after a Herdr update the script either rebuilds them or stops and names the patch that no longer fits.
- `mods/ntamas-pane/main.js`: Herdr's `sheet-pane` with the folder chip, a separate branch label, and the Arrange panels button. Uses `path-picker`'s and `panel-arrange`'s icons, so install those too.
- `keys.json`: `ctrl-shift-a` → `mod.open:panel-arrange`.
