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
- Files and Changes move together, and their buttons follow them. Right of the terminals (Herdr's spot) the buttons are in the tab bar as usual. Anywhere else the tab bar drops them and the panel carries a 34 px header with Files and Changes and a chevron: click a panel to open or switch to it, click the shown one or the chevron to collapse. Collapsed, the panel shrinks to that header (a strip in the sidebar or under the terminals, a 44 px icon rail left of the terminals), so the buttons never leave the panel. It reopens at the size it had.
- A panel moved between a row (left/right) and a column (under the terminals) gets a default size for that direction (Files & Changes 368 wide / 300 tall, Spaces and Agents 260 / 220); within the same direction it keeps the size you dragged it to.
- Clicking the folder chip opens the `path-picker` mod for that pane.

## Built from

- `layouts/ntamas.json`: Herdr 0.1.20's `layouts/main.json` with the pane header mod changed to `ntamas-pane`, and `main` wrapped in a `center` column (divider 1 px border) so panels can sit under it. Options are saved under `settings.json`'s `layouts.ntamas`.
- `mods/panel-arrange/arrange.js` (pure, tested in `tests/arrange.test.mjs`): `readArrangement(tree)` finds the units `spaces`, `agents` and `panel` in `sidebar-lists` (sidebar), in `sheet` before or after `center` (left/right) or in `center` after `main` (bottom), and whether `sidebar` comes first in `root`. `applyArrangement(tree, arr)` detaches the units and puts them back in order, sets `size`/`min`/`max` for the direction, hides `sidebar-lists` when empty, swaps `root`'s children to flip the sidebar, and swaps `sheet-left-margin` / `sheet-right-margin` so the margin next to the sidebar keeps its id (the tab bar shows it when the sidebar is hidden). Node ids Herdr's mods use (`sidebar`, `panel`, `panel-body`, `files`, `changes`, `spaces`, `agents`) never change.
- `mods/panel-arrange/main.js`: the dialog. Drags use `on_mouse_down` on a tile, `on_window_mouse_move` on the root (pointer, threshold 4 px) and on each zone and tile (hit test against their own bounds; tiles set the insert index by halves), and `on_window_mouse_up`. A drop runs `layout.set {layout: applyArrangement(layout(), next)}`.
- `mods/panel-arrange/head.js`: that header, drawn by the same mod with `props: { part: "head" }` in a `panel-head` block that `applyArrangement` adds as the panel's first child away from the right (and removes on the right). Collapse and open go through `setPanelClosed(tree, closed, size)`: `panel-body.hidden`, the panel's size/min/max, and the header's size (weight 1 for the rail). The open size is kept per slot in the mod's localStorage. Moving a closed panel to the right gives it `hidden: true` again, so the tab bar takes over.
- `mods/ntamas-tabs/`: a copy of Herdr 0.1.20's `sheet-tabs` (tab bar) with one change: when the panel is not right of the terminals it draws no Files / Changes buttons and leaves the panel's visibility (and its per-space memory) alone. The layout uses it instead of `sheet-tabs`.
- `mods/ntamas-pane/main.js`: Herdr's `sheet-pane` with the folder chip, a separate branch label, and the Arrange panels button. Uses `path-picker`'s and `panel-arrange`'s icons, so install those too.
- `keys.json`: `ctrl-shift-a` → `mod.open:panel-arrange`.
