// Generated copy of space-groups/mods/space-groups/groups.js. Don't edit.
// Space groups: named, colored, foldable sections in the Spaces list.
// Pure functions over the stored state; no herdr imports (tested in
// tests/groups.test.mjs). ntamas-side carries a generated copy
// (scripts/make-clones.mjs): edit this one.
//
// Stored in shared("ntamas.space-groups"):
//   { groups: [{ id, name, color, folded }], member: { <space id>: <group id> } }
// `color` is a theme color name (ansi1..ansi6) or "#rrggbb".

export const KEY = "ntamas.space-groups";
export const PENDING = "ntamas.space-groups.pending";
export const COLORS = [
  ["ansi6", "Cyan"], ["ansi3", "Yellow"], ["ansi4", "Blue"], ["ansi5", "Magenta"], ["ansi2", "Green"], ["ansi1", "Red"],
  ["#e8873a", "Orange"], ["#14b8a6", "Teal"], ["#ec4899", "Pink"], ["#8b8f98", "Gray"],
];

export function normalize(raw) {
  const groups = Array.isArray(raw?.groups) ? raw.groups.filter((g) => g && typeof g.id === "string")
    .map((g) => ({ id: g.id, name: String(g.name ?? "Group"), color: typeof g.color === "string" ? g.color : COLORS[0][0], folded: Boolean(g.folded) })) : [];
  const ids = new Set(groups.map((g) => g.id));
  const member = {};
  for (const [space, group] of Object.entries(raw?.member ?? {})) if (ids.has(group)) member[space] = group;
  return { groups, member };
}

export const groupOf = (state, spaceId) => state.groups.find((g) => g.id === state.member[spaceId]) ?? null;

const newId = (state) => {
  let n = state.groups.length + 1;
  while (state.groups.some((g) => g.id === `g${n}`)) n++;
  return `g${n}`;
};

/** A color not used yet, if there is one. */
export function nextColor(state) {
  const used = new Set(state.groups.map((g) => g.color));
  return (COLORS.find(([c]) => !used.has(c)) ?? COLORS[state.groups.length % COLORS.length])[0];
}

export function createGroup(state, { name, color, spaces = [] } = {}) {
  const id = newId(state);
  const group = { id, name: (name ?? "").trim() || "Group", color: color ?? nextColor(state), folded: false };
  const member = { ...state.member };
  for (const s of spaces) member[s] = id;
  return { state: { groups: [...state.groups, group], member }, id };
}

export function updateGroup(state, id, patch) {
  return { ...state, groups: state.groups.map((g) => g.id !== id ? g : {
    ...g,
    ...(patch.name !== undefined ? { name: String(patch.name).trim() || g.name } : {}),
    ...(patch.color !== undefined ? { color: patch.color } : {}),
    ...(patch.folded !== undefined ? { folded: Boolean(patch.folded) } : {}),
  }) };
}

/** Deletes the group; its spaces become ungrouped (they are not closed). */
export function deleteGroup(state, id) {
  const member = Object.fromEntries(Object.entries(state.member).filter(([, g]) => g !== id));
  return { groups: state.groups.filter((g) => g.id !== id), member };
}

export function moveGroup(state, id, delta) {
  const i = state.groups.findIndex((g) => g.id === id), j = i + delta;
  if (i < 0 || j < 0 || j >= state.groups.length) return state;
  const groups = [...state.groups];
  [groups[i], groups[j]] = [groups[j], groups[i]];
  return { ...state, groups };
}

/** Puts a space in a group (null: out of any group). */
export function assign(state, spaceId, groupId) {
  const member = { ...state.member };
  if (groupId && state.groups.some((g) => g.id === groupId)) member[spaceId] = groupId;
  else delete member[spaceId];
  return { ...state, member };
}

/**
 * Sorts the Spaces list's rows ({ w: space, tree }) so ungrouped spaces come
 * first, then each group's in group order. A worktree row (tree: true) stays
 * under the row before it. Stable otherwise. Returns a new array.
 */
export function sortByGroup(rows, state) {
  const rank = (id) => {
    const i = state.groups.findIndex((g) => g.id === state.member[id]);
    return i < 0 ? -1 : i;
  };
  const blocks = [];
  for (const r of rows) {
    if (r.tree && blocks.length) blocks[blocks.length - 1].rows.push(r);
    else blocks.push({ rank: rank(r.w.id), rows: [r] });
  }
  return blocks.map((b, i) => ({ ...b, i })).sort((a, b) => a.rank - b.rank || a.i - b.i).flatMap((b) => b.rows);
}

/**
 * What the list shows, in order: { row } for an ungrouped space, { head: group,
 * count, hasActive } for a group, { row, group } for a space in a group (left
 * out when the group is folded). Worktree rows follow their checkout's group.
 * `showEmpty`: also groups with no spaces here (the local computer's section).
 */
export function entries(rows, state, showEmpty = true) {
  const of = new Map();
  let last = null;
  for (const r of rows) {
    const g = r.tree && last !== null ? last : state.member[r.w.id] ?? null;
    if (!r.tree) last = g;
    of.set(r, state.groups.some((x) => x.id === g) ? g : null);
  }
  const out = rows.filter((r) => of.get(r) === null).map((row) => ({ row }));
  for (const group of state.groups) {
    const mine = rows.filter((r) => of.get(r) === group.id);
    if (!mine.length && !showEmpty) continue;
    out.push({ head: group, count: mine.filter((r) => !r.tree).length, hasActive: mine.some((r) => r.w.active) });
    if (!group.folded) for (const row of mine) out.push({ row, group });
  }
  return out;
}

/** Where the active space shows among `entries` (its folded group's header when hidden), or -1. */
export function activeEntry(list) {
  const row = list.findIndex((e) => e.row?.w.active);
  return row >= 0 ? row : list.findIndex((e) => e.head && e.hasActive);
}

/** New spaces made with a group's "+" join that group. */
export function adoptNew(state, pending, spaceIds, now = Date.now()) {
  if (!pending?.group || now - (pending.at ?? 0) > 15000) return null;
  const known = new Set(pending.known ?? []);
  const fresh = spaceIds.filter((id) => !known.has(id));
  if (!fresh.length) return null;
  let next = state;
  for (const id of fresh) next = assign(next, id, pending.group);
  return next;
}
