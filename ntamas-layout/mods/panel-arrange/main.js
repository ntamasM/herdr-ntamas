// Arrange panels: a map of the window where Spaces, Agents and Files & Changes
// are dragged between the sidebar, left of the terminals, right of them and
// under them, and the sidebar is dragged to the other side of the window.
// Every drop rewrites the shown layout with layout.set, so the real window
// changes at once and Herdr saves it in the layout file.
//
// Opens with mod.open:panel-arrange (ctrl-shift-a, the palette, or the
// layout button in a pane header). Esc or Done closes it.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { layout, run, theme, props, closeOverlay } from "herdr";
import { readArrangement, applyArrangement, move, find, sameArrangement, DEFAULT, LABELS } from "./arrange.js";
import { PanelHead } from "./head.js";

const ICON = (n) => `mods/panel-arrange/icons/${n}.svg`;
const UNIT_ICON = { spaces: "layers", agents: "bot", panel: "files" };
const SLOT_NAME = { sidebar: "Sidebar", left: "Left of terminals", right: "Right of terminals", bottom: "Under terminals" };

const inside = (e) => {
  const p = e.local_position, b = e.bounds;
  if (!p || !b) return false;
  const w = b.size?.width ?? b.width, h = b.size?.height ?? b.height;
  return p.x >= 0 && p.y >= 0 && p.x < w && p.y < h;
};

export default class PanelArrange extends View {
  init(_props, cx) {
    // The same mod draws the Files / Changes panel's own header (part "head").
    if (props()?.part === "head") { this.head = new PanelHead(); return; }
    this.drag = null; // { unit, x, y, moved }
    this.over = null; // { slot, at } while dragging a panel; { side } while dragging the sidebar
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.error = null;
  }

  close() {
    const id = props()?.overlay;
    if (id) closeOverlay(id);
  }

  arrangement() {
    const tree = layout();
    if (!find(tree, "sidebar-lists") || !find(tree, "sheet")) return null;
    return readArrangement(tree);
  }

  apply(next, cx) {
    const now = this.arrangement();
    if (!now || sameArrangement(now, next)) return;
    try {
      run("layout.set", { layout: applyArrangement(layout(), next) });
      this.error = null;
    } catch (e) {
      this.error = String(e?.message ?? e);
    }
    cx.notify();
  }

  drop(cx) {
    const d = this.drag, o = this.over;
    this.drag = null;
    this.over = null;
    if (!d?.moved || !o) return cx.notify();
    const now = this.arrangement();
    if (!now) return cx.notify();
    if (d.unit === "sidebar") this.apply({ ...now, flip: o.side === "right" }, cx);
    else this.apply(move(now, d.unit, o.slot, o.at), cx);
    cx.notify();
  }

  // ---- drawing ----

  tile(t, unit, slot, index, horizontal) {
    const dragging = this.drag?.unit === unit && this.drag.moved;
    const before = this.drag?.moved && this.over?.slot === slot && this.over.at === index && this.drag.unit !== "sidebar";
    const bar = div().flex_none().bg(t.accent).rounded(2).when(horizontal, (el) => el.w(3).h_full()).when(!horizontal, (el) => el.h(3).w_full());
    const el = h_flex()
      .id(`pa-tile-${unit}`)
      .h(34)
      .px(10)
      .gap(8)
      .items_center()
      .rounded(7)
      .border_1()
      .border_color(t.border)
      .bg(t.background)
      .text_color(t.foreground)
      .text_size(12.5)
      .cursor_grab()
      .when(dragging, (el) => el.opacity(0.35))
      .hover((s) => s.border_color(t.accent))
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        this.drag = { unit, x: e.position.x, y: e.position.y, moved: false };
        cx.notify();
      })
      .on_window_mouse_move((e, cx) => {
        if (!this.drag?.moved || this.drag.unit === "sidebar" || !inside(e)) return;
        const b = e.bounds, w = b.size?.width ?? b.width, h = b.size?.height ?? b.height;
        const after = horizontal ? e.local_position.x > w / 2 : e.local_position.y > h / 2;
        const at = index + (after ? 1 : 0);
        if (this.over?.slot !== slot || this.over.at !== at) { this.over = { slot, at }; cx.notify(); }
      })
      .child(svg(ICON("grip")).size(13).flex_none().text_color(t.dim))
      .child(svg(ICON(UNIT_ICON[unit])).size(14).flex_none().text_color(t.muted))
      .child(div().truncate().child(LABELS[unit]));
    return horizontal
      ? h_flex().gap(4).flex_1().min_w(0).when(before, (x) => x.child(bar)).child(el.flex_1().min_w(0))
      : v_flex().gap(4).when(before, (x) => x.child(bar)).child(el);
  }

  zone(t, slot, units, { horizontal = false, grow = false, w = null, h = null } = {}) {
    const hot = this.drag?.moved && this.drag.unit !== "sidebar" && this.over?.slot === slot;
    const end = hot && this.over.at === units.length;
    const bar = div().flex_none().bg(t.accent).rounded(2).when(horizontal, (el) => el.w(3).h(34)).when(!horizontal, (el) => el.h(3).w_full());
    const box = (horizontal ? h_flex() : v_flex())
      .id(`pa-zone-${slot}`)
      .p(6)
      .gap(6)
      .rounded(8)
      .border_1()
      .border_color(hot ? t.accent : t.border)
      .bg(hot ? t.accent + "18" : t.chrome ?? t.background)
      .when(grow, (el) => el.flex_1())
      .when(w !== null, (el) => el.w(w).flex_none())
      .when(h !== null, (el) => el.h(h).flex_none())
      .min_w(0)
      .min_h(0)
      .on_window_mouse_move((e, cx) => {
        if (!this.drag?.moved || this.drag.unit === "sidebar" || !inside(e)) return;
        // Over a tile, the tile decides the index; on empty space, go last.
        if (this.over?.slot !== slot) { this.over = { slot, at: units.length }; cx.notify(); }
      })
      .children(units.map((u, i) => this.tile(t, u, slot, i, horizontal)))
      .when(end, (el) => el.child(bar))
      .when(units.length === 0, (el) => el.child(
        div().flex_1().flex().items_center().justify_center().text_size(11).text_color(hot ? t.accent : t.dim)
          .child(this.drag?.moved ? "Drop here" : "Empty")));
    return v_flex().gap(4).min_w(0).min_h(0)
      .when(grow, (el) => el.flex_1())
      .when(w !== null, (el) => el.w(w).flex_none())
      .when(slot !== "sidebar", (el) => el.child(div().text_size(10.5).text_color(t.dim).truncate().child(SLOT_NAME[slot])))
      .child(box.when(!grow && h === null, (el) => el.flex_1()));
  }

  sidebarZone(t, arr) {
    const dragging = this.drag?.unit === "sidebar" && this.drag.moved;
    return v_flex().w(180).flex_none().gap(4).min_h(0).when(dragging, (el) => el.opacity(0.45))
      .child(
        h_flex()
          .id("pa-sidebar-grip")
          .gap(6)
          .items_center()
          .text_size(10.5)
          .text_color(t.dim)
          .cursor_grab()
          .hover((s) => s.text_color(t.foreground))
          .tooltip("Drag to the other side of the window")
          .on_mouse_down("left", (e, cx) => {
            cx.stop_propagation();
            this.drag = { unit: "sidebar", x: e.position.x, y: e.position.y, moved: false };
            cx.notify();
          })
          .child(svg(ICON("grip")).size(11))
          .child(div().flex_1().child(SLOT_NAME.sidebar))
          .child(svg(ICON("arrow-left-right")).size(11)),
      )
      .child(this.zone(t, "sidebar", arr.slots.sidebar, { grow: true }));
  }

  render() {
    if (this.head) return this.head.render();
    const t = theme();
    const arr = this.arrangement();
    const root = v_flex()
      .id("panel-arrange")
      .track_focus(this.handle)
      .size_full()
      .relative()
      .p(18)
      .gap(12)
      .bg(t.popover ?? t.background)
      .text_color(t.foreground)
      .on_key_down((e, cx) => {
        if (e.key === "escape") {
          if (this.drag) { this.drag = null; this.over = null; cx.notify(); }
          else this.close();
          cx.stop_propagation();
        }
      })
      .on_window_mouse_move((e, cx) => {
        if (!this.drag) return;
        this.pointer = e.local_position;
        if (!this.drag.moved && Math.hypot(e.position.x - this.drag.x, e.position.y - this.drag.y) > 4) this.drag.moved = true;
        if (this.drag.moved && this.drag.unit === "sidebar") {
          const w = e.bounds?.size?.width ?? e.bounds?.width ?? 0;
          const side = e.local_position.x > w / 2 ? "right" : "left";
          if (this.over?.side !== side) this.over = { side };
        }
        cx.notify();
      })
      .on_window_mouse_up("left", (_e, cx) => { if (this.drag) this.drop(cx); });

    const button = (id, label, onClick, primary = false) =>
      div().id(id).px(12).h(28).flex().items_center().rounded(7).text_size(12.5).cursor_pointer()
        .when(primary, (el) => el.bg(t.accent).text_color(t.background ?? "#ffffff"))
        .when(!primary, (el) => el.border_1().border_color(t.border).text_color(t.foreground).hover((s) => s.bg(t.hover)))
        .on_click((_e, cx) => onClick(cx))
        .child(label);

    root.child(
      h_flex().items_center().gap(10)
        .child(v_flex().flex_1().gap(2)
          .child(div().text_size(15).font_semibold().child("Arrange panels"))
          .child(div().text_size(11.5).text_color(t.dim).child("Drag a panel to another spot, or the sidebar to the other side. The window changes as you drop.")))
        .child(button("pa-reset", "Reset", (cx) => this.apply(DEFAULT, cx)))
        .child(button("pa-done", "Done", () => this.close(), true)),
    );

    if (!arr) {
      return root.child(div().p(12).text_color(t.dim).child("This layout can't be arranged. Switch to the ntamas layout (ctrl-shift-l) and open this again."));
    }

    const flipPreview = this.drag?.unit === "sidebar" && this.drag.moved ? this.over?.side === "right" : arr.flip;
    const work = v_flex().flex_1().min_w(0).gap(6)
      .child(h_flex().h(22).flex_none().px(8).items_center().rounded(6).bg(t.hover).text_size(10.5).text_color(t.dim).child("Tabs"))
      .child(h_flex().flex_1().min_h(0).gap(6).items_stretch()
        .child(this.zone(t, "left", arr.slots.left, { w: 130 }))
        .child(v_flex().flex_1().min_w(0).gap(6)
          .child(v_flex().flex_1().min_h(0).items_center().justify_center().gap(6).rounded(8).border_1().border_color(t.border)
            .bg(t.background).text_color(t.dim).text_size(12)
            .child(svg(ICON("terminal")).size(20))
            .child("Terminals"))
          .child(this.zone(t, "bottom", arr.slots.bottom, { horizontal: true, h: 52 })))
        .child(this.zone(t, "right", arr.slots.right, { w: 180 })));
    const side = this.sidebarZone(t, arr);
    root.child(h_flex().flex_1().min_h(0).gap(8).p(8).items_stretch().rounded(10).border_1().border_color(t.border)
      .children(flipPreview ? [work, side] : [side, work]));

    if (this.error) root.child(div().text_size(11.5).text_color(t.blocked ?? t.dim).child(this.error));

    if (this.drag?.moved && this.pointer) {
      const label = this.drag.unit === "sidebar" ? SLOT_NAME.sidebar : LABELS[this.drag.unit];
      root.child(h_flex().absolute().left(this.pointer.x + 12).top(this.pointer.y + 8).px(10).h(28).gap(6).items_center()
        .rounded(7).bg(t.accent).text_color(t.background ?? "#ffffff").text_size(12).shadow_md().child(label));
    }
    return root;
  }
}
