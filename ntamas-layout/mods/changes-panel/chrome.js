// The collapse button, the icon rail and the switch between them, for the Changes panel.
import { div, svg } from "gpui-kit";
import { v_flex } from "gpui-base";
import { layout, run, theme, shared, setShared } from "herdr";
import { unitMode, setClosed, liftedUnit } from "./arrange.js";

const UNIT = "changes";
const LABEL = "Changes";
const GLYPH = "mods/changes/changes.svg";
const icons = (n) => "mods/changes-panel/icons/" + n + ".svg";

function toggle() {
  const tree = layout();
  run("layout.set", { layout: setClosed(tree, UNIT, unitMode(tree, UNIT) === "full") });
}

/** Draws the panel, or the rail icon when it is closed in a dock of closed panels. */
export function wrap(view, cx) {
  if (unitMode(layout(), UNIT) !== "rail") return view.__render(cx);
  const t = theme();
  return v_flex().id(UNIT + "-rail").size_full().items_center().justify_center()
    .child(div().id(UNIT + "-rail-open").size(30).flex().items_center().justify_center().rounded(7)
      .text_color(t.muted).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip("Open " + LABEL)
      .on_click((_e, cx) => { cx.stop_propagation(); toggle(); })
      .child(svg(GLYPH).size(15)));
}

/** At the top of the right dock the tab bar draws this panel's title row. */
export function lifted() {
  return liftedUnit(layout()) === UNIT;
}

/** What the tab bar needs for that title (only written when it changes). */
export function publish(value) {
  const key = "ntamas.title." + UNIT;
  if (JSON.stringify(shared(key) ?? null) !== JSON.stringify(value)) setShared(key, value);
}

/** Runs `action` once each time the tab bar's back arrow is clicked. */
export function onBack(view, action) {
  const n = shared("ntamas.back." + UNIT) ?? 0;
  if (view.__back === undefined) view.__back = n;
  else if (view.__back !== n) { view.__back = n; action(); }
}

/** The chevron at the start of the title row: › closed, ⌄ open. */
export function collapseButton() {
  const t = theme();
  const open = unitMode(layout(), UNIT) === "full";
  return div().id(UNIT + "-collapse").flex_none().p(2).ml(-6).rounded(4).text_color(t.dim).cursor_pointer()
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .tooltip(open ? "Collapse " + LABEL : "Open " + LABEL)
    .on_click((_e, cx) => { cx.stop_propagation(); toggle(); })
    .child(svg(icons(open ? "chevron-down" : "chevron-right")).size(14));
}
