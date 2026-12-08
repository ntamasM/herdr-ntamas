// Generated copy of tab-mover/mods/tab-mover/move-tab.js. Don't edit.
// Moves a tab to another space, programs still running. Used by this mod's dialog
// (main.js) and, as generated copies (scripts/make-clones.mjs), by ntamas-menu
// (the tab menu's "Move to ‹space›" items) and ntamas-tabs (that menu's height).
//
// Herdr has no "move tab to space" command, but it shows every terminal where
// its labels say (herdr.space, herdr.tab), and a tab id it doesn't know becomes
// a new tab. So: park each of the tab's terminals (the pane goes, the program
// keeps running, the old tab closes), then relabel them with the target space
// and one new tab id: Herdr adopts them there, still running, history and all.
// Park must come first: a terminal relabeled while it still has a pane stays put.
import { panes, spaces, run, hc } from "herdr";

export const COMMAND = "ntamas.move-tab";

const hex = (n) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
// Labels use ids local to the terminal's machine: strip a remote space's "<machine>/".
const localId = (id) => (id.includes("/") ? id.slice(id.indexOf("/") + 1) : id);

/** The tab menu's "Move to ‹space›" items: [label, command, args] like Herdr's menu items. */
export function moveItems(tabId) {
  const sp = spaces();
  const from = sp.find((s) => s.tabs.some((x) => x.id === tabId));
  if (!from) return [];
  const hasTerminal = panes().some((p) => p.tab === tabId && p.terminal);
  if (!hasTerminal) return [];
  return sp.filter((s) => s.id !== from.id && (s.machine ?? null) === (from.machine ?? null)).slice(0, 12)
    .map((s) => [`Move to ${s.name}`, COMMAND, { id: tabId, space: s.id }]);
}

/** `done` runs at the end, moved or not. */
export function moveTab(tabId, spaceId, cx, done = () => {}) {
  const sp = spaces();
  const from = sp.find((s) => s.tabs.some((x) => x.id === tabId));
  const to = sp.find((s) => s.id === spaceId);
  if (!from || !to || from.id === to.id || (from.machine ?? null) !== (to.machine ?? null)) return done();
  const tab = from.tabs.find((x) => x.id === tabId);
  const terminals = panes().filter((p) => p.tab === tabId && p.terminal).map((p) => p.terminal);
  if (!terminals.length) return done(); // a tab with only mod panes has no terminal to carry
  const newTab = "tb" + hex(32);
  const prefix = to.machine ? `${to.machine}/` : "";
  cx.spawn(async (cx) => {
    try {
      for (const terminal of terminals) run("terminal.park", { terminal });
      // Wait for the parks to apply (core keep off), at most 4 s.
      for (let i = 0; i < 40; i++) {
        const states = await Promise.all(terminals.map((tm) => hc(["get", tm]).then((r) => { try { return JSON.parse(r.stdout).keep; } catch { return null; } })));
        if (states.every((k) => k === false)) break;
        await cx.sleep(100);
      }
      for (const terminal of terminals) {
        const r = await hc(["label", terminal, `herdr.space=${localId(to.id)}`, `herdr.tab=${newTab}`]);
        if (r.code !== 0) throw new Error(r.stderr || r.stdout);
      }
      // Show it where it went, with its name.
      for (let i = 0; i < 40; i++) {
        if (spaces().some((s) => s.tabs.some((x) => x.id === prefix + newTab))) break;
        await cx.sleep(100);
      }
      if (tab?.named) run("tab.rename", { id: prefix + newTab, name: tab.name });
      run("space.select", { id: to.id });
      run("tab.select", { id: prefix + newTab });
    } catch (e) {
      console.error(`[ntamas] moving tab ${tabId} to ${spaceId} failed: ${e}`);
    } finally {
      done();
    }
  });
}

/** The tab menu's height: Rename, New tab, the Move items, Close, with separators. */
export function menuHeight(tabId) {
  const n = moveItems(tabId).length;
  return 10 + 3 * 31 + 9 + (n ? 9 + n * 31 : 0);
}
