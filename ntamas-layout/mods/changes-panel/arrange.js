// Generated copy of ntamas-layout/mods/panel-arrange/arrange.js. Don't edit.
// Reads and rewrites where the movable panels sit in the ntamas layout.
// Pure functions over the layout tree (layouts/*.json); no herdr imports.
// The files-panel and changes-panel mods carry a generated copy of this file
// (scripts/make-clones.mjs): edit this one.
//
// Panels (block ids):
//   spaces, agents   drawn by ntamas-side (Herdr's sheet-side with space groups)
//   files, changes   drawn by files-panel / changes-panel (Herdr's Files and
//                    Changes with a collapse button); they can be closed:
//                    collapsed to their 34 px title row
// Slots:
//   sidebar  the full-height sidebar column ("sidebar-lists")
//   left     the "dock-left" column, left of the terminals
//   right    the "dock-right" column, right of the terminals
//   bottom   under the terminals (the "center" column, after "main")
// Panels in the sidebar and the docks stack top to bottom and share the
// height; under the terminals each has its own height. A left dock holding
// only closed panels becomes a 44 px rail of icons; a right one is hidden and
// its panels get buttons in the tab bar ("tucked", like Herdr's own panel). Files or Changes at the top
// of the right dock is "lifted": its title row is drawn in the tab bar (by
// ntamas-tabs) instead, and closed it shrinks to nothing under that title.
// Plus `flip`: the sidebar on the right edge of the window.

export const UNITS = ["spaces", "agents", "files", "changes"];
export const SLOTS = ["sidebar", "left", "right", "bottom"];
export const LABELS = { spaces: "Spaces", agents: "Agents", files: "Files", changes: "Changes" };
export const CLOSABLE = ["files", "changes"];
export const MOD = { files: "files-panel", changes: "changes-panel" };

export const DEFAULT = { flip: false, slots: { sidebar: ["spaces", "agents"], left: [], right: ["files", "changes"], bottom: [] } };
export const DEFAULT_CLOSED = { files: true, changes: true };

const STRIP = 34;
const RAIL = 44;
const DOCK = 368;
const HEIGHT = { spaces: 220, agents: 220, files: 300, changes: 300 };

const clone = (x) => JSON.parse(JSON.stringify(x));

export function find(node, id, parent = null) {
  if (!node || typeof node !== "object") return null;
  if (node.id === id) return { node, parent };
  for (const c of node.children ?? []) {
    const r = find(c, id, node);
    if (r) return r;
  }
  return null;
}

const ids = (node) => (node?.children ?? []).map((c) => c.id);

/** Where each panel is now. Understands the older single Files & Changes "panel". */
export function readArrangement(tree) {
  const slots = { sidebar: [], left: [], right: [], bottom: [] };
  const expand = (id) => (id === "panel" ? ["files", "changes"] : UNITS.includes(id) ? [id] : []);
  for (const id of ids(find(tree, "sidebar-lists")?.node)) slots.sidebar.push(...expand(id));
  for (const id of ids(find(tree, "dock-left")?.node)) slots.left.push(...expand(id));
  for (const id of ids(find(tree, "dock-right")?.node)) slots.right.push(...expand(id));
  for (const id of ids(find(tree, "center")?.node)) slots.bottom.push(...expand(id));
  // Older trees: panels directly in the sheet row.
  const kids = ids(find(tree, "sheet")?.node);
  const mid = kids.findIndex((id) => id === "center" || id === "main");
  kids.forEach((id, i) => { if (i !== mid) slots[i < mid ? "left" : "right"].push(...expand(id)); });
  const flip = tree?.children?.[0]?.id !== "sidebar";
  return { flip, slots };
}

export function sameArrangement(a, b) {
  return a.flip === b.flip && SLOTS.every((s) => (a.slots[s] ?? []).join() === (b.slots[s] ?? []).join());
}

export function slotOf(arr, unit) {
  return SLOTS.find((s) => (arr.slots[s] ?? []).includes(unit)) ?? null;
}

/** Moves `unit` into `slot` before index `at` (end when null). Returns a new arrangement. */
export function move(arr, unit, slot, at = null) {
  const next = { flip: arr.flip, slots: Object.fromEntries(SLOTS.map((s) => [s, [...(arr.slots[s] ?? [])]])) };
  let from = null, fromIndex = -1;
  for (const s of SLOTS) {
    const i = next.slots[s].indexOf(unit);
    if (i >= 0) { from = s; fromIndex = i; next.slots[s].splice(i, 1); }
  }
  let i = at ?? next.slots[slot].length;
  if (from === slot && fromIndex >= 0 && fromIndex < i) i -= 1;
  next.slots[slot].splice(Math.max(0, Math.min(i, next.slots[slot].length)), 0, unit);
  return next;
}

/** Closed: collapsed to its title row (or to nothing when lifted). */
export function isClosed(node) {
  return Boolean(node) && (node.size?.px === STRIP || node.size?.px === 0) && node.max === node.size.px;
}

function liftable(arr, closed) {
  const units = arr.slots.right ?? [];
  const first = units[0];
  if (!CLOSABLE.includes(first)) return null;
  if (units.every((u) => CLOSABLE.includes(u) && closed[u])) return null; // a rail
  return first;
}

/** The right dock's panels when they are all closed (the dock is hidden): buttons in the tab bar. */
export function tuckedUnits(tree) {
  if (find(tree, "panel")) return [];
  const arr = readArrangement(tree), closed = readClosed(tree);
  const units = arr.slots.right ?? [];
  return units.length && units.every((u) => CLOSABLE.includes(u) && closed[u]) ? units : [];
}

/** Files or Changes when it is at the top of an open right dock: its title goes in the tab bar. */
export function liftedUnit(tree) {
  if (find(tree, "panel")) return null;
  return liftable(readArrangement(tree), readClosed(tree));
}

/** Which panels are closed now. The older "panel" counts as both, closed when hidden. */
export function readClosed(tree) {
  const out = {};
  const old = find(tree, "panel")?.node;
  for (const u of CLOSABLE) {
    const n = find(tree, u)?.node;
    out[u] = old
      ? Boolean(old.hidden) || Boolean(find(tree, "panel-body")?.node?.hidden)
      : n && n.content?.mod === MOD[u] ? isClosed(n) : Boolean(DEFAULT_CLOSED[u]);
  }
  return out;
}

/** "full", "strip" (closed: title row only), "lifted" (closed, title in the tab bar), "tucked" (closed, right dock hidden, a tab-bar button) or "rail" (closed, in a left dock of only closed panels: an icon). */
export function unitMode(tree, unit) {
  const arr = readArrangement(tree);
  const closed = readClosed(tree);
  if (!CLOSABLE.includes(unit) || !closed[unit]) return "full";
  if (liftable(arr, closed) === unit) return "lifted";
  const slot = slotOf(arr, unit);
  if (slot === "right" && arr.slots.right.every((u) => CLOSABLE.includes(u) && closed[u])) return "tucked";
  if ((slot === "left" || slot === "right") && arr.slots[slot].every((u) => CLOSABLE.includes(u) && closed[u])) return "rail";
  return "strip";
}

function placeUnit(node, unit, slot, closed, wasBottom, lifted) {
  if (closed) {
    const px = lifted ? 0 : STRIP;
    node.size = { px };
    node.min = px;
    node.max = px;
    return node;
  }
  if (slot === "bottom") {
    const keep = wasBottom && node.size?.px && node.size.px !== STRIP;
    node.size = { px: keep ? node.size.px : HEIGHT[unit] };
    node.min = 100;
    node.max = 900;
    return node;
  }
  node.size = { weight: 1 };
  node.min = 90;
  delete node.max;
  return node;
}

function unitNode(unit, old) {
  if (!CLOSABLE.includes(unit)) return old;
  const n = old ? clone(old) : { id: unit, type: "block" };
  n.type = "block";
  n.content = { mod: MOD[unit], props: { ...(old?.content?.props ?? {}), bare: true } };
  delete n.hidden;
  return n;
}

function dock(id) {
  return { id, type: "column", size: { px: DOCK }, min: 220, max: 900, divider: { width: 1, color: "border", hover: "accent", active: "accent" }, children: [] };
}

/**
 * A new tree with the panels where `arr` says, closed as `closed` says (any
 * panel not named keeps its state). The input tree is not changed. Older
 * trees (one Files & Changes "panel") are upgraded.
 */
export function applyArrangement(tree, arr, closed = {}) {
  const t = clone(tree);
  const now = readArrangement(t);
  const shut = { ...readClosed(t), ...closed };

  // Take the panels out, wherever they are.
  const take = (id) => {
    const hit = find(t, id);
    if (!hit) return null;
    hit.parent.children = hit.parent.children.filter((c) => c !== hit.node);
    return hit.node;
  };
  const nodes = {};
  for (const u of UNITS) nodes[u] = take(u);
  take("panel-head");
  take("panel");
  for (const u of CLOSABLE) nodes[u] = unitNode(u, nodes[u]);

  const lists = find(t, "sidebar-lists")?.node;
  const sheet = find(t, "sheet")?.node;
  if (!lists || !sheet) throw new Error("This layout has no sidebar-lists or sheet: is it the ntamas layout?");

  let center = find(t, "center")?.node;
  if (!center) {
    const i = sheet.children.findIndex((c) => c.id === "main");
    if (i < 0) throw new Error("This layout has no main block");
    center = { id: "center", type: "column", divider: { width: 1, color: "border" }, children: [sheet.children[i]] };
    sheet.children.splice(i, 1, center);
  }
  const main = center.children.find((c) => c.id === "main");
  const left = find(t, "dock-left")?.node ?? dock("dock-left");
  const right = find(t, "dock-right")?.node ?? dock("dock-right");

  const lifted = liftable(arr, shut);
  const put = (slot) => (arr.slots[slot] ?? []).filter((u) => nodes[u])
    .map((u) => placeUnit(nodes[u], u, slot, CLOSABLE.includes(u) && shut[u], slotOf(now, u) === "bottom", slot === "right" && u === lifted));
  lists.children = put("sidebar");
  if (lists.children.length) delete lists.hidden; else lists.hidden = true;
  left.children = put("left");
  right.children = put("right");
  center.children = [main, ...put("bottom")];
  for (const [d, slot] of [[left, "left"], [right, "right"]]) {
    const units = arr.slots[slot] ?? [];
    if (!units.length) { d.hidden = true; continue; }
    delete d.hidden;
    if (slot === "right" && units.every((u) => CLOSABLE.includes(u) && shut[u])) {
      d.hidden = true;
      if (d.size?.px === RAIL) { d.size = { px: DOCK }; d.min = 220; d.max = 900; }
    } else if (units.every((u) => CLOSABLE.includes(u) && shut[u])) {
      d.size = { px: RAIL }; d.min = RAIL; d.max = RAIL;
    } else {
      if (!d.size?.px || d.size.px === RAIL) d.size = { px: DOCK };
      d.min = 220; d.max = 900;
    }
  }
  sheet.children = [left, center, right];

  // The sidebar parts (top, spaces, agents, footer) use the copy with space groups.
  const walk = (n) => {
    if (n?.content?.mod === "sheet-side") n.content.mod = "ntamas-side";
    for (const c of n?.children ?? []) walk(c);
  };
  walk(t);

  // Layout options written for the older "panel" now style the docks.
  for (const opt of Object.values(t.options ?? {})) {
    for (const patch of Object.values(opt?.set ?? {})) {
      if (patch && patch.panel) {
        if (!patch["dock-left"]) patch["dock-left"] = clone(patch.panel);
        if (!patch["dock-right"]) patch["dock-right"] = clone(patch.panel);
        delete patch.panel;
      }
    }
  }

  // Sidebar side. The margin ids keep their meaning ("next to the sidebar" /
  // "at the far edge"), because the tab bar shows sheet-left-margin when the
  // sidebar is hidden.
  const sidebar = t.children.find((c) => c.id === "sidebar");
  const work = t.children.find((c) => c.id === "work");
  if (sidebar && work) t.children = arr.flip ? [work, sidebar] : [sidebar, work];
  const body = find(t, "work-body")?.node;
  if (body) {
    const near = body.children.find((c) => c.id === "sheet-left-margin");
    const far = body.children.find((c) => c.id === "sheet-right-margin");
    const mid = body.children.filter((c) => c !== near && c !== far);
    if (near && far) body.children = arr.flip ? [far, ...mid, near] : [near, ...mid, far];
  }
  return t;
}

/** A new tree with one panel opened or closed, everything else as it is. */
export function setClosed(tree, unit, closed) {
  return applyArrangement(tree, readArrangement(tree), { [unit]: closed });
}
