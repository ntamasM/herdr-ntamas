// Move tab to space. Two ways in:
//   - the palette ("Move tab to space…"): lists the other spaces for the
//     current tab; ↑/↓ and Enter, or click
//   - props { move: { id, space }, label } (the tab menu's "Move to ‹space›"
//     items open it so): does that move right away
// While moving it shows "Moving tab to …" and closes itself when the tab has
// arrived. A dialog, not a popup: a popup's work stops when it closes, and any
// click elsewhere closes a popup.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, closeOverlay, spaces } from "herdr";
import { moveItems, moveTab } from "./move-tab.js";

export default class TabMover extends View {
  init(_props, cx) {
    this.at = 0;
    this.handle = cx.focus_handle();
    this.handle.focus();
    const p = props() ?? {};
    if (p.move) this.start(p.move, p.label, cx);
    else {
      const space = spaces().find((s) => s.active);
      this.tab = space?.tabs.find((x) => x.active) ?? null;
    }
  }

  close() { closeOverlay(props()?.overlay); }

  start(move, label, cx) {
    this.moving = label ?? "Moving tab…";
    moveTab(move.id, move.space, cx, () => this.close());
    cx.notify();
  }

  render(cx) {
    const t = theme();
    if (this.moving) {
      return h_flex().id("tab-mover").size_full().px(18).gap(10).items_center().bg(t.popover).text_size(13).text_color(t.foreground)
        .child(svg("mods/workspace-chrome/spinner.svg").size(14).flex_none().text_color(t.muted).spin(900))
        .child(div().flex_1().min_w(0).truncate().child(this.moving));
    }
    const items = this.tab ? moveItems(this.tab.id) : [];
    const pick = (i, cx) => {
      const it = items[i];
      if (it) this.start(it[2], it[0].replace("Move to", `Moving ${this.tab.name} to`) + "…", cx);
    };
    return v_flex().id("tab-mover").track_focus(this.handle).size_full().p(14).gap(8).bg(t.popover).text_size(13).text_color(t.foreground)
      .on_key_down((e, cx) => {
        if (e.key === "escape") this.close();
        else if (e.key === "down" && items.length) this.at = (this.at + 1) % items.length;
        else if (e.key === "up" && items.length) this.at = (this.at + items.length - 1) % items.length;
        else if (e.key === "enter") pick(this.at, cx);
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(div().font_semibold().child(this.tab ? `Move “${this.tab.name}” to` : "Move tab to"))
      .when(!items.length, (el) => el.child(div().text_size(12).text_color(t.dim)
        .child(this.tab ? "No other space on this machine, or this tab has no terminal to move." : "No tab is open.")))
      .child(v_flex().id("tab-mover-list").flex_1().min_h(0).overflow_y_scroll().gap(2).children(items.map((it, i) =>
        h_flex().id(`tab-mover-${i}`).h(30).px(8).gap(9).flex_none().items_center().rounded(7).cursor_pointer()
          .when(i === this.at, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => pick(i, cx))
          .child(svg("mods/workspace-chrome/layers.svg").size(14).flex_none().text_color(t.muted))
          .child(div().flex_1().min_w(0).truncate().child(it[0].replace("Move to ", ""))))))
      .child(div().text_size(11).text_color(t.dim).child("Programs keep running. ↑↓ Enter · Esc"));
  }
}
