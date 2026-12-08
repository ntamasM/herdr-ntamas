# space-groups

Groups for the Spaces list in the sidebar: named, colored sections you can fold.

## Using it

- **Make a group:** the folder button next to "Spaces", **New group…** in a space's right-click menu (the group starts with that space), or **New space group…** in the palette. Pick a name and one of 10 colors.
- **Put spaces in it:** drag a space onto the group's header, drop it between the group's spaces, or use **Move to ‹group›** in the space's right-click menu. **Remove from ‹group›** takes it out.
- **New space in a group:** the + on the group's header.
- **Fold:** click the header. A folded group that holds the current space shows a dot.
- **Edit:** double-click or right-click the header, or its pen button: rename, recolor, move the group up or down, or delete it. Deleting a group keeps its spaces; they just become ungrouped.
- Ungrouped spaces come first, then each group in its order. Herdr's own space order follows, so next/previous space and the space shortcuts match what you see. Worktree spaces stay under their checkout, in its group.
- With the sidebar folded to a rail, each group is a short colored bar (click to fold, right-click to edit).
- Spaces on other machines can be grouped too; an empty group shows only under this computer.

## How it's made

- `mods/space-groups/groups.js`: the pure logic (tested in `tests/groups.test.mjs`). Groups are kept in the shared value `ntamas.space-groups` as `{ groups: [{ id, name, color, folded }], member: { <space id>: <group id> } }`, so they persist and every mod sees them. Colors are theme names (`ansi1`–`ansi6`) or `#rrggbb`.
- `mods/space-groups/view.js`: the group headers, the colored line beside a group's spaces, dropping onto a header, the menu items, and the "+" that makes a space join the group (`ntamas.space-groups.pending` remembers which spaces existed before, for 15 seconds).
- `mods/space-groups/main.js`: the New / Edit group dialog.
- Herdr's Spaces list belongs to its `sheet-side` mod, which has no hooks, so the drawing goes into `ntamas-side` (in `ntamas-layout/`), a copy of `sheet-side` that `scripts/make-clones.mjs` builds with a few anchored patches and a copy of `groups.js` and `view.js`. After a Herdr update, run the script again.
