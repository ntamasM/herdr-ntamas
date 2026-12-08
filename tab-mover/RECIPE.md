# tab-mover

Move a tab to another space, with everything in it still running: shell history, an agent in the middle of a task, split panes.

## Using it

- **Palette:** **Move tab to space…** lists your other spaces for the current tab. Pick one with ↑/↓ and Enter, or click it.
- **Right-click a tab** (with the `ntamas-layout` tab bar): **Move to ‹space›** items, between New tab and Close.

A "Moving tab to …" box shows for about a second and closes when the tab has arrived. The tab keeps its name, and you follow it there. Only spaces on the same machine are offered, and only for tabs with a terminal in them; a pane that shows a mod (a file, a board) can't be carried and closes with the old tab.

## How it's made

- `mods/tab-mover/move-tab.js`: Herdr has no command to move a tab between spaces, but it shows each terminal where its `herdr.space` / `herdr.tab` labels say, and a tab id it doesn't know becomes a new tab. So `moveTab` parks each of the tab's terminals (`terminal.park`: the pane goes, the program keeps running, the empty tab closes), waits until `hc get` shows core keep off, then relabels them (`hc label`) with the target space and one new tab id. Herdr adopts them there. Then it renames the new tab if the old one had a name, and selects it. Parking has to come first: a terminal relabeled while it still has a pane stays where it is.
- `mods/tab-mover/main.js`: the dialog. With `props: { move: { id, space }, label }` it moves at once (the tab menu opens it so); without, it lists the spaces. It's a dialog because a popup's work stops when the popup closes, and any click elsewhere closes a popup.
- `ntamas-layout`'s `ntamas-menu` and `ntamas-tabs` carry generated copies of `move-tab.js` (`scripts/make-clones.mjs`) for the menu items and the menu's height.
