// New / edit space group: name, color, order, delete. Opened from the Spaces
// list (a group header's pen, double-click or right-click; "New group…" in a
// space's menu; the folder-plus button by "Spaces") and from the palette.
// props: { group } to edit one, { space } to make a group holding that space,
// nothing for a new empty group.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { theme, props, closeOverlay, shared, setShared, spaces } from "herdr";
import { KEY, COLORS, normalize, createGroup, updateGroup, deleteGroup, moveGroup, nextColor } from "./groups.js";

const fillOf = (t, color) => /^#[0-9a-f]{6}$/i.test(color ?? "") ? color : t[color] ?? t.ansi6;

export default class SpaceGroups extends View {
  init(_props, cx) {
    const p = props() ?? {};
    const state = normalize(shared(KEY));
    this.groupId = state.groups.some((g) => g.id === p.group) ? p.group : null;
    this.space = p.space ?? null;
    const g = state.groups.find((x) => x.id === this.groupId);
    this.color = g?.color ?? nextColor(state);
    this.confirming = false;
    this.input = InputState.new({ placeholder: "Group name" });
    const spaceName = this.space ? spaces().find((s) => s.id === this.space)?.name : null;
    this.input.set_value(g?.name ?? "");
    if (!g && spaceName) this.input.set_value("");
    this.input.on("submit", () => this.save());
    this.input.focus();
    cx.timer.after(200, () => this.input.focus());
  }

  close() { closeOverlay(props()?.overlay); }

  save() {
    const name = this.input.value().trim();
    let state = normalize(shared(KEY));
    if (this.groupId) state = updateGroup(state, this.groupId, { name: name || undefined, color: this.color });
    else state = createGroup(state, { name, color: this.color, spaces: this.space ? [this.space] : [] }).state;
    setShared(KEY, state);
    this.close();
  }

  remove() {
    if (!this.confirming) { this.confirming = true; return; }
    setShared(KEY, deleteGroup(normalize(shared(KEY)), this.groupId));
    this.close();
  }

  render(cx) {
    const t = theme();
    const state = normalize(shared(KEY));
    const editing = Boolean(this.groupId);
    const at = state.groups.findIndex((g) => g.id === this.groupId);
    const members = editing ? Object.values(state.member).filter((g) => g === this.groupId).length : 0;
    const button = (id, label, action, { primary = false, danger = false, enabled = true } = {}) =>
      div().id(id).h(30).px(14).flex().items_center().rounded(7).text_size(12.5).flex_none()
        .when(primary, (b) => b.bg(t.solid).text_color(t.solid_foreground))
        .when(!primary, (b) => b.border_1().border_color(danger ? t.ansi1 : t.border).text_color(danger ? t.ansi1 : t.foreground))
        .when(enabled, (b) => b.cursor_pointer().hover((s) => s.opacity(0.85)).on_click((_e, cx) => { action(); cx.notify(); }))
        .when(!enabled, (b) => b.opacity(0.4))
        .child(label);
    return v_flex().id("space-groups").size_full().p(18).gap(14).bg(t.popover).text_color(t.foreground).text_size(13)
      .on_key_down((e, cx) => { if (e.key === "escape") { cx.stop_propagation(); this.close(); } })
      .child(div().text_size(15).font_semibold().child(editing ? "Edit group" : "New space group"))
      .child(h_flex().h(34).px(10).rounded(8).border_1().border_color(t.accent).items_center()
        .child(div().size(10).rounded(3).mr(8).flex_none().bg(fillOf(t, this.color)))
        .child(Input.new(this.input).flex_1().h_full().text_size(13).text_color(t.foreground)))
      .child(v_flex().gap(6)
        .child(div().text_size(11.5).text_color(t.dim).child("Color"))
        .child(h_flex().gap(6).flex_wrap().children(COLORS.map(([c, label]) =>
          div().id(`group-color-${c}`).size(22).rounded(6).cursor_pointer().bg(fillOf(t, c)).tooltip(label)
            .border_2().border_color(this.color === c ? t.foreground : "#00000000")
            .on_click((_e, cx) => { this.color = c; cx.notify(); })))))
      .when(editing, (el) => el.child(h_flex().gap(8).items_center().text_size(12).text_color(t.dim)
        .child(div().flex_1().child(`${members} space${members === 1 ? "" : "s"} · position ${at + 1} of ${state.groups.length}`))
        .child(button("group-up", "Move up", () => setShared(KEY, moveGroup(normalize(shared(KEY)), this.groupId, -1)), { enabled: at > 0 }))
        .child(button("group-down", "Move down", () => setShared(KEY, moveGroup(normalize(shared(KEY)), this.groupId, 1)), { enabled: at < state.groups.length - 1 }))))
      .child(div().flex_1())
      .child(h_flex().gap(8).items_center()
        .when(editing, (el) => el.child(button("group-delete", this.confirming ? "Delete? Spaces stay" : "Delete group", () => this.remove(), { danger: true })))
        .child(div().flex_1())
        .child(button("group-cancel", "Cancel", () => this.close()))
        .child(button("group-save", editing ? "Save" : "Create", () => this.save(), { primary: true })));
  }
}
