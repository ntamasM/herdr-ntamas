// Git: pull / push / sync for the focused terminal's repo, from the palette.
// The same bar the Changes panel shows (sync.js), in a dialog that also says
// when there is nothing to do. Esc or Close closes it.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, closeOverlay, exec, focused, panes, spaces } from "herdr";
import { Sync } from "./sync.js";

function location() {
  const f = focused(), space = spaces().find((s) => s.active);
  const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
  const on = f?.pane === null ? (f.terminal?.includes("/") ? f.terminal.split("/")[0] : null) : space?.machine ?? null;
  return { cwd: pane?.cwd || f?.cwd || space?.folder, on };
}

export default class GitSync extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.sync = new Sync();
    this.busy = false;
    this.root = null;
    this.on = null;
    this.error = null;
    const { cwd, on } = location();
    if (!cwd) { this.error = "No folder"; return; }
    cx.spawn(async (cx) => {
      try {
        const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd, on });
        if (top.code !== 0) this.error = "Not a git repository";
        else { this.root = top.stdout.trim(); this.on = on; }
      } catch (e) { this.error = String(e); }
      cx.notify();
    });
  }

  // What Sync expects of its view.
  refresh(cx) { cx.notify(); }

  close() { closeOverlay(props()?.overlay); }

  render(cx) {
    const t = theme();
    if (this.root) this.sync.tick(this, cx);
    const s = this.sync.state;
    const bar = this.root ? this.sync.bar(this, t, cx) : null;
    const status = this.error ? this.error
      : !this.root || (!s && this.sync.checking) ? "Checking…"
      : !s ? "Detached HEAD: nothing to pull or push"
      : bar ? null
      : s.upstream ? `Up to date with ${s.upstream}` : `${s.branch} has no remote to push to`;
    return v_flex().id("git-sync").track_focus(this.handle).size_full().p(16).gap(10).bg(t.popover).text_size(13).text_color(t.foreground)
      .on_key_down((e, cx) => { if (e.key === "escape") { cx.stop_propagation(); this.close(); } })
      .child(h_flex().gap(8).items_center()
        .child(div().font_semibold().child("Git"))
        .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(this.root ?? "")))
      .when(Boolean(bar), (el) => el.child(bar.px(0).pt(0)))
      .when(Boolean(status), (el) => el.child(div().text_size(12.5).text_color(t.muted).child(status)))
      .child(div().flex_1())
      .child(h_flex().child(div().flex_1())
        .child(div().id("git-sync-close").h(28).px(12).flex().items_center().rounded(7).border_1().border_color(t.border)
          .cursor_pointer().hover((h) => h.bg(t.hover)).text_size(12.5)
          .on_click((_e, cx) => { cx.stop_propagation(); this.close(); }).child("Close")));
  }
}
