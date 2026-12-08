// Generated copy of space-groups/mods/space-groups/view.js. Don't edit.
// Draws space groups inside the Spaces list (ntamas-side, a copy of Herdr's
// sheet-side, calls these; scripts/make-clones.mjs copies this file there).
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { shared, setShared, spaces, openOverlay, run } from "herdr";
import { KEY, PENDING, normalize, updateGroup, assign, groupOf, entries, activeEntry, sortByGroup, adoptNew } from "./groups.js";

const chrome = (name, size) => svg(`mods/workspace-chrome/${name}.svg`).size(size).flex_none();
export const readState = () => normalize(shared(KEY));
const save = (state) => setShared(KEY, state);
export const fillOf = (t, color) => /^#[0-9a-f]{6}$/i.test(color ?? "") ? color : t[color] ?? t.ansi6;

export function editGroup(props) {
  openOverlay({ mod: "space-groups", kind: "dialog", width: 380, height: 300, props });
}

/** Called from the list's ordering: rows sorted by group; adopts spaces made from a group's "+". */
export function sortRows(rows) {
  let state = readState();
  const adopted = adoptNew(state, shared(PENDING), spaces().map((s) => s.id));
  if (adopted) { state = adopted; save(state); setShared(PENDING, null); }
  return state.groups.length ? sortByGroup(rows, state) : rows;
}

/** A dropped space joins the group of the space it was dropped on. */
export function adoptGroup(from, onto) {
  const state = readState();
  const group = state.member[onto] ?? null;
  if ((state.member[from] ?? null) !== group) save(assign(state, from, group));
}

/**
 * The list's children for `rows`, with group headers. `list` is the SpaceList
 * (its `pressed` is the space being dragged). Returns { items, activeAt }.
 */
export function groupRows(list, rows, draw, t, collapsed, local) {
  const state = readState();
  if (!state.groups.length) return { items: rows.map(draw), activeAt: rows.findIndex((r) => r.w.active) };
  const all = entries(rows, state, local);
  const items = all.map((e) => {
    if (e.head) return header(list, e, t, collapsed);
    const el = draw(e.row);
    if (!e.group || collapsed) return el;
    return h_flex().flex_none().items_center()
      .child(div().w(2).h(e.row.tree ? 18 : 20).ml(collapsed ? 0 : 7).mr(3).rounded(1).flex_none().bg(fillOf(t, e.group.color)).opacity(0.7))
      .child(el.flex_1().min_w(0));
  });
  return { items, activeAt: activeEntry(all) };
}

function header(list, { head: g, count, hasActive }, t, collapsed) {
  const fill = fillOf(t, g.color);
  const toggle = () => save(updateGroup(readState(), g.id, { folded: !g.folded }));
  const dropHere = (cx) => {
    const from = list.pressed;
    if (from === null || from === undefined) return false;
    list.pressed = null; list.over = null;
    save(assign(readState(), from, g.id));
    cx.notify();
    return true;
  };
  if (collapsed) {
    return h_flex().id(`space-group-${g.id}`).flex_none().justify_center().py(4).cursor_pointer()
      .tooltip(`${g.name} (${count})${g.folded ? ", folded" : ""}`)
      .on_mouse_up("left", (_e, cx) => { if (!dropHere(cx)) toggle(); })
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); editGroup({ group: g.id }); })
      .child(div().w(g.folded ? 18 : 22).h(3).rounded(2).bg(fill).opacity(g.folded && !hasActive ? 0.6 : 1));
  }
  const small = (id, icon, tip, action) => div().id(id).flex_none().p(3).rounded(4).text_color(t.dim)
    .hover((s) => s.bg(t.hover).text_color(t.foreground)).tooltip(tip)
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_mouse_up("left", (_e, cx) => cx.stop_propagation())
    .on_click((_e, cx) => { cx.stop_propagation(); action(); })
    .child(chrome(icon, 11));
  return h_flex().id(`space-group-${g.id}`).h(26).mt(4).flex_none().px(6).gap(6).items_center().rounded(6)
    .text_size(11.5).font_medium().text_color(t.muted).cursor_pointer()
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .when(list.pressed !== null && list.pressed !== undefined, (el) => el.border_1().border_color(fill))
    .on_mouse_up("left", (e, cx) => {
      if (dropHere(cx)) return;
      if (e.click_count === 2) editGroup({ group: g.id }); else toggle();
    })
    .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); editGroup({ group: g.id }); })
    .child(chrome(g.folded ? "chevron-right" : "chevron-down", 11))
    .child(div().size(8).rounded(2).flex_none().bg(fill))
    .child(div().flex_1().min_w(0).truncate().child(g.name))
    .when(g.folded && hasActive, (el) => el.child(div().size(5).rounded(3).flex_none().bg(t.accent)))
    .child(div().flex_none().text_size(10.5).text_color(t.dim).child(String(count)))
    .child(small(`space-group-edit-${g.id}`, "square-pen", "Edit group", () => editGroup({ group: g.id })))
    .child(small(`space-group-new-${g.id}`, "plus", `New space in ${g.name}`, () => {
      setShared(PENDING, { group: g.id, known: spaces().map((s) => s.id), at: Date.now() });
      run("space.new");
    }));
}

/** Extra items for a space's right-click menu. */
export function menuItems(spaceId, close) {
  const state = readState();
  const current = groupOf(state, spaceId);
  const items = state.groups.filter((g) => g.id !== current?.id).slice(0, 8).map((g, i) => ({
    label: `Move to ${g.name}`, icon: "folder", separated: i === 0,
    action: () => { close(); save(assign(readState(), spaceId, g.id)); },
  }));
  if (current) items.push({ label: `Remove from ${current.name}`, icon: "minus", separated: !items.length,
    action: () => { close(); save(assign(readState(), spaceId, null)); } });
  items.push({ label: "New group…", icon: "folder-plus", separated: !items.length && !current,
    action: () => { close(); editGroup({ space: spaceId }); } });
  return items;
}

export const menuExtraHeight = (spaceId) => 31 * menuItems(spaceId, () => {}).length + 8;
