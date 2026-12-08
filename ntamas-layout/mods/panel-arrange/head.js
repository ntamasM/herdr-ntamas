// The Files / Changes header the panel carries when it is not right of the
// terminals (the tab bar's buttons only show there). Click a panel to open
// it there; click the shown one, or the chevron, to collapse the panel to
// this header. Left of the terminals a collapsed panel is a vertical rail.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { layout, run, theme, shared } from "herdr";
import { find, panelSlot, isClosed, setPanelClosed } from "./arrange.js";

const PANELS = [
  { id: "files", label: "Files", icon: "mods/files/file.svg" },
  { id: "changes", label: "Changes", icon: "mods/changes/changes.svg" },
];
const ICON = (n) => `mods/panel-arrange/icons/${n}.svg`;
const sizeKey = (slot) => `panel-size-${slot}`;

function setLayout(tree) {
  run("layout.set", { layout: tree });
}

export class PanelHead {
  open(id) {
    const tree = layout();
    const slot = panelSlot(tree);
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(sizeKey(slot)) ?? "null"); } catch {}
    const next = setPanelClosed(tree, false, saved);
    const body = find(next, "panel-body")?.node;
    if (body && id) body.active = id;
    setLayout(next);
  }

  close() {
    const tree = layout();
    const slot = panelSlot(tree);
    const panel = find(tree, "panel")?.node;
    if (panel?.size && !isClosed(panel)) localStorage.setItem(sizeKey(slot), JSON.stringify(panel.size));
    setLayout(setPanelClosed(tree, true));
  }

  select(id) {
    const tree = layout();
    const panel = find(tree, "panel")?.node;
    const body = find(tree, "panel-body")?.node;
    if (!panel || !body) return;
    if (isClosed(panel)) this.open(id);
    else if (body.active === id) this.close();
    else run("layout.select", { stack: "panel-body", child: id });
  }

  render() {
    const t = theme();
    const tree = layout();
    const panel = find(tree, "panel")?.node;
    const body = find(tree, "panel-body")?.node;
    if (!panel || !body) return div();
    const slot = panelSlot(tree);
    const closed = isClosed(panel);
    const enabled = shared("workspace.panels") ?? ["files", "changes"];
    const shown = PANELS.filter((p) => enabled.includes(p.id));
    const rail = closed && slot === "left";

    const button = (p) => {
      const on = !closed && body.active === p.id;
      return h_flex()
        .id(`ph-${p.id}`)
        .h(26)
        .flex_none()
        .items_center()
        .gap(6)
        .rounded(7)
        .text_size(12.5)
        .cursor_pointer()
        .when(rail, (el) => el.w(30).justify_center().tooltip(p.label))
        .when(!rail, (el) => el.px(9))
        .when(on, (el) => el.bg(t.selected ?? t.hover))
        .text_color(on ? t.foreground : t.muted)
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.select(p.id); })
        .child(svg(p.icon).size(14))
        .when(!rail, (el) => el.child(p.label));
    };

    if (rail) {
      return v_flex().id("panel-head").size_full().pt(8).gap(6).items_center().bg(t.background)
        .children(shown.map(button));
    }
    const chevron = closed ? (slot === "bottom" ? "chevron-up" : "chevron-down") : slot === "bottom" ? "chevron-down" : slot === "left" ? "chevron-left" : "chevron-up";
    return h_flex()
      .id("panel-head")
      .size_full()
      .px(6)
      .gap(2)
      .items_center()
      .bg(t.background)
      .when(!closed, (el) => el.border_b_1().border_color(t.border))
      .children(shown.map(button))
      .child(div().flex_1())
      .child(
        div()
          .id("ph-toggle")
          .p(4)
          .rounded(5)
          .text_color(t.dim)
          .cursor_pointer()
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .tooltip(closed ? "Open panel" : "Collapse panel")
          .on_click((_e, cx) => { cx.stop_propagation(); closed ? this.open(body.active) : this.close(); })
          .child(svg(ICON(chevron)).size(14)),
      );
  }
}
