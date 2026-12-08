// Reads and rewrites where the movable panels sit in the ntamas layout.
// Pure functions over the layout tree (layouts/*.json); no herdr imports.
//
// Movable units (node ids that Herdr's own mods look up, so they never change):
//   spaces, agents   blocks drawn by sheet-side
//   panel            the Files / Changes column (its "panel-body" stack is what
//                    the tab bar's Files and Changes buttons switch and show)
// Slots:
//   sidebar  the full-height sidebar column (its "sidebar-lists" column)
//   left     inside the sheet, left of the terminals
//   right    inside the sheet, right of the terminals
//   bottom   under the terminals (the "center" column around "main")
// Plus `flip`: the sidebar on the right edge of the window instead of the left.

export const UNITS = ["spaces", "agents", "panel"];
export const SLOTS = ["sidebar", "left", "right", "bottom"];
export const LABELS = { spaces: "Spaces", agents: "Agents", panel: "Files & Changes" };

export const DEFAULT = { flip: false, slots: { sidebar: ["spaces", "agents"], left: [], right: ["panel"], bottom: [] } };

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

/** Where each unit is now. Units missing from the tree are left out. */
export function readArrangement(tree) {
  const slots = { sidebar: [], left: [], right: [], bottom: [] };
  const lists = find(tree, "sidebar-lists")?.node;
  const sheet = find(tree, "sheet")?.node;
  const center = find(tree, "center")?.node;
  for (const c of lists?.children ?? []) if (UNITS.includes(c.id)) slots.sidebar.push(c.id);
  if (sheet) {
    const mid = sheet.children.findIndex((c) => c.id === "center" || c.id === "main");
    sheet.children.forEach((c, i) => {
      if (UNITS.includes(c.id)) slots[i < mid ? "left" : "right"].push(c.id);
    });
  }
  for (const c of center?.children ?? []) if (UNITS.includes(c.id)) slots.bottom.push(c.id);
  const flip = tree?.children?.[0]?.id !== "sidebar";
  return { flip, slots };
}

export function sameArrangement(a, b) {
  return a.flip === b.flip && SLOTS.every((s) => (a.slots[s] ?? []).join() === (b.slots[s] ?? []).join());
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

// Sizes along the axis of the slot a unit lands in. Herdr keeps a node's
// `size` along its parent's axis, so moving between a row and a column picks
// a sensible default instead of reusing a width as a height.
const WIDTH = { spaces: 260, agents: 260, panel: 368 };
const HEIGHT = { spaces: 220, agents: 220, panel: 300 };

function axisOf(slot) {
  return slot === "sidebar" ? "weight" : slot === "bottom" ? "height" : "width";
}

function place(node, unit, slot, wasAxis) {
  const axis = axisOf(slot);
  if (axis === "weight") {
    node.size = { weight: 1 };
    node.min = 90;
    delete node.max;
    return node;
  }
  const keep = wasAxis === axis && node.size?.px;
  node.size = { px: keep ? node.size.px : axis === "width" ? WIDTH[unit] : HEIGHT[unit] };
  if (unit === "panel") { node.min = axis === "width" ? 280 : 140; node.max = 900; }
  else { node.min = axis === "width" ? 160 : 100; node.max = 700; }
  return node;
}

/** A new tree with the units where `arr` says. The input tree is not changed. */
export function applyArrangement(tree, arr) {
  const t = clone(tree);
  const now = readArrangement(t);
  const slotOf = Object.fromEntries(SLOTS.flatMap((s) => now.slots[s].map((u) => [u, s])));

  // Take the units out, wherever they are.
  const nodes = {};
  for (const u of UNITS) {
    const hit = find(t, u);
    if (!hit) continue;
    nodes[u] = hit.node;
    hit.parent.children = hit.parent.children.filter((c) => c !== hit.node);
  }

  const lists = find(t, "sidebar-lists")?.node;
  const sheet = find(t, "sheet")?.node;
  if (!lists || !sheet) throw new Error("This layout has no sidebar-lists or sheet: is it the ntamas layout?");

  // The terminals sit in a "center" column so panels can go under them.
  let center = find(t, "center")?.node;
  if (!center) {
    const i = sheet.children.findIndex((c) => c.id === "main");
    if (i < 0) throw new Error("This layout has no main block");
    center = { id: "center", type: "column", divider: { width: 1, color: "border" }, children: [sheet.children[i]] };
    sheet.children.splice(i, 1, center);
  }
  const main = center.children.find((c) => c.id === "main");

  const put = (slot) => (arr.slots[slot] ?? []).filter((u) => nodes[u]).map((u) => place(nodes[u], u, slot, axisOf(slotOf[u])));
  lists.children = put("sidebar");
  lists.hidden = lists.children.length === 0 ? true : undefined;
  if (lists.hidden === undefined) delete lists.hidden;
  sheet.children = [...put("left"), center, ...put("right")];
  center.children = [main, ...put("bottom")];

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
