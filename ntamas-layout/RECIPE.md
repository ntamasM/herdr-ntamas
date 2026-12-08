# ntamas layout

Herdr's default `main` layout where the panels can be moved, plus a folder chip in every pane header. Open **Arrange panels** (`Ctrl+Shift+A`, the palette, or the layout button that shows when a pane header is hovered) and drag Spaces, Agents or Files & Changes to another spot, or the sidebar to the other side of the window. The real window changes on each drop and Herdr saves it in the layout file.

![ntamas layout](preview.png)

## What you see

- The same window as Herdr's default layout, with the panels wherever you put them.
- Each pane header shows, left to right: the program icon and name, a folder chip (folder icon + the pane's folder, `~` for home; tooltip "Change folder"), the git branch, then the status marks, and on hover: Arrange panels, split right, split down, zoom, close.
- Arrange panels is a 760 × 500 dialog: a title, Reset and Done, and a map of the window. The sidebar column (with a grip and a ⇄ icon in its heading) sits on the side it is on; next to it a Tabs strip, then "Left of terminals", the Terminals box with "Under terminals" below it, and "Right of terminals". Panels are tiles with a grip, an icon and a name. While dragging, the tile under the pointer fades, a label follows the pointer, the target slot gets an accent border and tint, and an accent bar shows where the tile will land.

## How it behaves

- Drag a tile to another slot or position and release: the layout is rewritten at once. Esc while dragging cancels the drag; Esc otherwise closes the dialog.
- Drag the sidebar's heading to the other half of the map to put the sidebar on that side of the window.
- Reset puts everything back where Herdr's default layout has it.
- Files and Changes move together: the tab bar's Files and Changes buttons keep switching and showing them wherever they are.
- A panel moved between a row (left/right) and a column (under the terminals) gets a default size for that direction (Files & Changes 368 wide / 300 tall, Spaces and Agents 260 / 220); within the same direction it keeps the size you dragged it to.
- Clicking the folder chip opens the `path-picker` mod for that pane.

## Built from

- `layouts/ntamas.json`: Herdr 0.1.20's `layouts/main.json` with the pane header mod changed to `ntamas-pane`, and `main` wrapped in a `center` column (divider 1 px border) so panels can sit under it. Options are saved under `settings.json`'s `layouts.ntamas`.
- `mods/panel-arrange/arrange.js` (pure, tested in `tests/arrange.test.mjs`): `readArrangement(tree)` finds the units `spaces`, `agents` and `panel` in `sidebar-lists` (sidebar), in `sheet` before or after `center` (left/right) or in `center` after `main` (bottom), and whether `sidebar` comes first in `root`. `applyArrangement(tree, arr)` detaches the units and puts them back in order, sets `size`/`min`/`max` for the direction, hides `sidebar-lists` when empty, swaps `root`'s children to flip the sidebar, and swaps `sheet-left-margin` / `sheet-right-margin` so the margin next to the sidebar keeps its id (the tab bar shows it when the sidebar is hidden). Node ids Herdr's mods use (`sidebar`, `panel`, `panel-body`, `files`, `changes`, `spaces`, `agents`) never change.
- `mods/panel-arrange/main.js`: the dialog. Drags use `on_mouse_down` on a tile, `on_window_mouse_move` on the root (pointer, threshold 4 px) and on each zone and tile (hit test against their own bounds; tiles set the insert index by halves), and `on_window_mouse_up`. A drop runs `layout.set {layout: applyArrangement(layout(), next)}`.
- `mods/ntamas-pane/main.js`: Herdr's `sheet-pane` with the folder chip, a separate branch label, and the Arrange panels button. Uses `path-picker`'s and `panel-arrange`'s icons, so install those too.
- `keys.json`: `ctrl-shift-a` → `mod.open:panel-arrange`.
