// Generated copy of ntamas-layout/mods/panel-arrange/lift.js. Don't edit.
// The title row of the panel at the top of the right dock, drawn in the tab
// bar right above the dock (the panel itself then draws no title row).
// The panel publishes what the row shows in shared("ntamas.title.<unit>").
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { layout, run, shared, setShared } from "herdr";
import { liftedUnit, tuckedUnits, unitMode, setClosed, find, LABELS } from "./arrange.js";

const ICONS = { files: "mods/files/file.svg", changes: "mods/changes/changes.svg" };

/** { unit, open, outer: px from the window's right edge to the dock's left edge } or null. */
export function liftInfo(root) {
  const unit = liftedUnit(root);
  if (!unit) return null;
  const dock = find(root, "dock-right")?.node;
  const body = find(root, "work-body")?.node;
  const edge = body?.children?.[body.children.length - 1];
  const margin = edge && edge.id !== "sheet" && !edge.hidden ? edge.size?.px ?? 0 : 0;
  return { unit, open: unitMode(root, unit) === "full", outer: (dock?.size?.px ?? 368) + margin + 1 };
}

/** Buttons that open the right dock's closed panels (the dock is hidden then), or null. */
export function tuckedButtons(root, t) {
  const units = tuckedUnits(root);
  if (!units.length) return null;
  return h_flex().h_full().flex_none().items_center().gap(2).children(units.map((u) =>
    h_flex().id("tucked-" + u).h(28).px(9).gap(6).flex_none().items_center().rounded(7).text_size(12.5).text_color(t.muted)
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).tooltip("Open " + LABELS[u])
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); run("layout.set", { layout: setClosed(layout(), u, false) }); })
      .child(svg(ICONS[u]).size(14)).child(LABELS[u])));
}

export function liftTitle(lift, width, t) {
  const { unit, open } = lift;
  const label = LABELS[unit];
  const info = shared("ntamas.title." + unit) ?? {};
  const stop = (_e, cx) => cx.stop_propagation();
  const toggle = (_e, cx) => { cx.stop_propagation(); run("layout.set", { layout: setClosed(layout(), unit, open) }); };
  const row = h_flex().id("lifted-title").w(width).h_full().flex_none().min_w(0).overflow_hidden().px(14).gap(8).items_center()
    .text_size(12.5).text_color(t.foreground)
    .child(div().id("lifted-collapse").flex_none().p(2).ml(-6).rounded(4).text_color(t.dim).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip(open ? "Collapse " + label : "Open " + label)
      .on_mouse_down("left", stop).on_click(toggle)
      .child(svg(`mods/ntamas-tabs/icons/${open ? "chevron-down" : "chevron-right"}.svg`).size(14)));
  if (unit === "files") {
    return row
      .when(Boolean(info.back), (el) => el.child(div().id("lifted-back").w(20).flex_none().cursor_pointer().text_color(t.muted)
        .on_mouse_down("left", stop)
        .on_click((_e, cx) => { cx.stop_propagation(); setShared("ntamas.back.files", (shared("ntamas.back.files") ?? 0) + 1); })
        .child("←")))
      .child(div().id("lifted-name").flex_none().font_medium().cursor_pointer().on_mouse_down("left", stop).on_click(toggle).child(label))
      .child(div().flex_1().min_w(0).truncate().text_right().text_color(t.dim).child(info.label ?? ""));
  }
  return row
    .child(div().id("lifted-name").flex_none().font_medium().cursor_pointer().on_mouse_down("left", stop).on_click(toggle).child(label))
    .child(div().flex_none().px(5).py(1).rounded(4).border_1().border_color(t.border).text_size(10).text_color(t.muted).child(`${info.count ?? 0} files`))
    .child(div().flex_1())
    .child(div().flex_none().text_size(11).text_color(t.ansi2).child(`+${info.add ?? 0}`))
    .child(div().flex_none().text_size(11).text_color(t.ansi1).child(`−${info.del ?? 0}`));
}
