// Generated copy of ntamas-layout/mods/panel-arrange/move-tab.js. Don't edit.
// Moves a tab to another space by dragging it from the tab bar onto a space in
// the sidebar. Copied into ntamas-tabs (drag source) and ntamas-side (drop
// target) by scripts/make-clones.mjs.
//
// Herdr has no "move tab to space" command, but it shows every terminal where
// its labels say (herdr.space, herdr.tab), and a tab id it doesn't know becomes
// a new tab. So: park each of the tab's terminals (the pane goes, the program
// keeps running, the old tab closes), then relabel them with the target space
// and one new tab id: Herdr adopts them there, still running, history and all.
// Park must come first: a terminal relabeled while it still has a pane stays put.
import { panes, spaces, run, hc, shared, setShared } from "herdr";

export const DRAG = "ntamas.tab-drag";

const hex = (n) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
const machineOf = (id) => (id.includes("/") ? id.split("/")[0] : null);
const localId = (id) => (id.includes("/") ? id.slice(id.indexOf("/") + 1) : id);

/** The tab bar calls this on every window mouse move: publishes the tab being dragged, clears it after. */
export function dragTick(pressed, space) {
  const now = shared(DRAG);
  if (pressed && space && now?.tab !== pressed) setShared(DRAG, { tab: pressed, space });
  else if (!pressed && now) setShared(DRAG, null);
}

/** Wraps a space's row in the sidebar: highlights it while a tab is dragged over it, and takes the drop. */
export function dropTarget(el, w, t) {
  const drag = shared(DRAG);
  const can = Boolean(drag) && drag.space !== w.id && (machineOf(drag.tab) ?? null) === (w.machine ?? null);
  if (!can) return el;
  return el
    .hover((s) => s.bg(t.accent + "33"))
    .on_mouse_up("left", (_e, cx) => {
      setShared(DRAG, null);
      cx.stop_propagation();
      moveTab(drag.tab, w.id, cx);
    });
}

export function moveTab(tabId, spaceId, cx) {
  const sp = spaces();
  const from = sp.find((s) => s.tabs.some((x) => x.id === tabId));
  const to = sp.find((s) => s.id === spaceId);
  if (!from || !to || from.id === to.id || (from.machine ?? null) !== (to.machine ?? null)) return;
  const tab = from.tabs.find((x) => x.id === tabId);
  const terminals = panes().filter((p) => p.tab === tabId && p.terminal).map((p) => p.terminal);
  if (!terminals.length) return; // a tab with only mod panes has no terminal to carry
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
    }
  });
}
