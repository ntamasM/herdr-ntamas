# git-sync

Pull, push and sync for the repo of the focused terminal, shown only when there is something to do.

## Using it

- **Palette:** **Git: pull / push / sync…** opens a small box for the focused terminal's repo. It says "Up to date with origin/main" when there's nothing to do.
- **Changes panel** (with `ntamas-layout`): the same bar sits above the commit box, only when there is something to do.

The button reads `Pull ↓2` when the upstream has new commits, `Push ↑1` when you have commits to send, `Sync ↓2 ↑1` (pull, then push) when both, and `Publish branch` when the branch has no upstream yet. It checks every 10 seconds and fetches in the background every 3 minutes. Pull is `git pull --no-edit --autostash`, so uncommitted work is set aside and put back. Errors (a conflict, a rejected push, no credentials) show in the bar, with × to dismiss; git never waits for a password there, it fails instead.

## How it's made

- `mods/git-sync/sync.js`: the `Sync` class (state, background check and fetch, the actions, the bar) and the pure `syncAction` / `syncCommands` (tested in `tests/sync.test.mjs`). A view using it provides `root`, `on` (machine), `busy` and `refresh(cx)`.
- `mods/git-sync/main.js`: the palette dialog.
- `ntamas-layout`'s `changes-panel` carries a generated copy (`scripts/make-clones.mjs`).
