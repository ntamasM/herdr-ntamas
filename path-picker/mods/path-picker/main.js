// Path picker: a Warp-style folder dropdown for a terminal pane.
//
// Opened as a popup (mod.open:path-picker, or a pane header button with
// props { pane }). Lists the folders next to the terminal's folder: type to
// filter, ↑/↓ to choose, Enter to `cd` there, → to look inside a folder,
// ← or Backspace (empty filter) to go up, Ctrl+Enter to open a new tab there,
// Esc to close. When the pane runs an agent instead of a shell, Enter opens a
// new tab in the folder so nothing is typed into the agent.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle } from "gpui-base";
import { panes, spaces, focused, props, run, hc, exec, home, appHome, readTextFile, writeTextFile, theme, closeOverlay, checking } from "herdr";
import { normalize, parent, join, tilde, isWindowsPath, shellKind, quietCdLine, sortNames, filterNames } from "./paths.js";

const ICON = (n) => `mods/path-picker/icons/${n}.svg`;
// The shell hooks (shell/herdr-cd.ps1, shell/herdr-cd.zsh) mark terminals it runs in, and reads the
// folder to go to from a per-terminal file when this chord is pressed.
const HOOK_KEY = "ctrl-alt-shift-f12";
const hookFile = (kind, terminal) => join(appHome(), `.path-picker-${kind}-${terminal}`);
const ROW = 30;

/** The pane this picker acts on: props().pane, else the focused one. */
function target() {
  const want = props()?.pane ?? focused()?.pane ?? null;
  const p = panes().find((x) => x.pane === want) ?? panes().find((x) => x.focused && x.terminal);
  if (!p || !p.terminal) return null;
  const space = spaces().find((s) => s.tabs.some((t) => t.id === p.tab));
  return { ...p, machine: space?.machine ?? null, space: space?.id ?? null };
}

/** Folder names inside `dir`, on this computer or on `machine`. */
async function listFolders(dir, machine) {
  if (!machine && isWindowsPath(dir)) {
    // `dir` runs from the folder itself, so the path never needs quoting.
    const r = await exec("cmd", ["/d", "/c", "chcp 65001>nul & dir /b /ad-h"], { cwd: dir, timeout: 8000 });
    if (r.code !== 0 && !r.stdout.trim()) throw new Error(r.stderr.trim() || "Can't open this folder");
    return r.stdout.split(/\r?\n/).filter(Boolean);
  }
  const r = await exec("sh", ["-c", "ls -1Ap | sed -n 's#/$##p'"], { cwd: dir, on: machine, timeout: 8000 });
  if (r.code !== 0) throw new Error(r.stderr.trim() || "Can't open this folder");
  return r.stdout.split("\n").filter(Boolean);
}

export default class PathPicker extends View {
  init(_props, cx) {
    this.t = target();
    this.dir = normalize(this.t?.cwd ?? "");
    this.names = [];
    this.error = null;
    this.loading = true;
    this.at = 0;
    this.filter = "";
    this.scroll = ScrollHandle.new();
    this.input = InputState.new({ placeholder: "Search directories…" });
    this.input.on("change", (_e, cx) => {
      this.filter = this.input.value();
      this.at = this.filter ? (this.rows().length > 1 ? 1 : 0) : 0;
      cx.notify();
    });
    this.input.on("submit", (_e, cx) => this.choose(this.rows()[this.at], cx, false));
    this.input.focus();
    cx.timer.after(300, () => this.input.focus());
    this.handle = cx.focus_handle();
    if (checking() || !this.dir) { this.loading = false; return; }
    this.load(this.dir, cx);
    this.hooked = false;
    const kind = shellKind(this.t?.program);
    if (this.t && !this.t.machine && (kind === "powershell" || kind === "posix")) {
      cx.spawn(async () => {
        try { this.hooked = Boolean(await readTextFile(hookFile("shell", this.t.terminal))); } catch {}
      });
    }
  }

  close() {
    const id = props()?.overlay;
    if (id) closeOverlay(id);
  }

  load(dir, cx, selectName = null) {
    this.dir = dir;
    this.loading = true;
    this.error = null;
    const ticket = (this.ticket = (this.ticket ?? 0) + 1);
    cx.notify();
    cx.spawn(async (cx) => {
      let names = [];
      let error = null;
      try {
        names = sortNames(await listFolders(dir, this.t?.machine ?? null));
      } catch (e) {
        error = String(e?.message ?? e);
      }
      if (ticket !== this.ticket) return;
      this.names = names;
      this.error = error;
      this.loading = false;
      this.filter = "";
      this.input.set_value("");
      const i = selectName ? names.indexOf(selectName) : -1;
      this.at = i >= 0 ? i + 1 : 0;
      cx.notify();
    });
  }

  /** Row 0 is the parent folder (when there is one); then the filtered folders. */
  rows() {
    const out = [];
    const up = parent(this.dir);
    if (up && !this.filter) out.push({ kind: "up", path: up, name: ".. (Parent Directory)" });
    for (const n of filterNames(this.names, this.filter)) out.push({ kind: "dir", path: join(this.dir, n), name: n });
    return out;
  }

  /** cd the terminal there; in an agent pane (or with newTab) open a tab there instead. */
  choose(r, cx, newTab) {
    if (!r) return;
    const t = this.t;
    if (!t) return this.close();
    const shell = t.program?.shell && t.status !== "working";
    if (newTab || !shell) {
      this.close();
      run("tab.new", { folder: r.path, ...(t.space ? { space: t.space } : {}) });
      return;
    }
    if (this.hooked) {
      // Warp-like: the shell's key handler changes folder and redraws its prompt;
      // nothing is typed. Close once the file is written and the key is sent.
      cx.spawn(async () => {
        try {
          const f = hookFile("cd", t.terminal);
          await writeTextFile(f, r.path, await readTextFile(f));
          run("terminal.send_key", { keys: HOOK_KEY, terminal: t.terminal });
        } catch {
          hc(["send", t.terminal, quietCdLine(shellKind(t.program), r.path)]).catch(() => {});
        }
        run("pane.focus", { pane: t.pane });
        this.close();
      });
      return;
    }
    const address = t.machine && !t.terminal.includes("/") ? `${t.machine}/${t.terminal}` : t.terminal;
    this.close();
    hc(["send", address, quietCdLine(shellKind(t.program), r.path)]).catch(() => {});
    run("pane.focus", { pane: t.pane });
  }

  browse(r, cx) {
    if (!r) return;
    if (r.kind === "up") this.load(r.path, cx, this.dir.split(/[\\/]/).pop());
    else this.load(r.path, cx);
  }

  up(cx) {
    const p = parent(this.dir);
    if (p) this.load(p, cx, this.dir.split(/[\\/]/).pop());
  }

  render(cx) {
    const t = theme();
    const rows = this.rows();
    this.at = Math.max(0, Math.min(this.at, rows.length - 1));
    const sel = rows[this.at];
    const shell = this.t?.program?.shell && this.t?.status !== "working";

    const row = (r, i) =>
      h_flex()
        .id(`pp-row-${i}`)
        .h(ROW)
        .flex_none()
        .mx(4)
        .px(10)
        .gap(8)
        .items_center()
        .rounded(6)
        .cursor_pointer()
        .text_color(r === sel ? t.foreground : t.muted)
        .when(r === sel, (el) => el.bg(t.accent + "40"))
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { this.at = i; this.choose(r, cx, false); })
        .child(svg(ICON(r.kind === "up" ? "arrow-up" : "folder")).size(14).flex_none().text_color(t.dim))
        .child(div().flex_1().truncate().child(r.name))
        .child(
          div()
            .id(`pp-in-${i}`)
            .flex_none()
            .p(3)
            .rounded(4)
            .text_color(t.dim)
            .hover((s) => s.bg(t.hover).text_color(t.foreground))
            .tooltip("Look inside (→)")
            .on_click((_e, cx) => { cx.stop_propagation(); this.browse(r, cx); })
            .child(svg(ICON("chevron-right")).size(13)),
        );

    const note = (text, color) => div().p(12).text_color(color ?? t.dim).child(text);
    const items = !this.t
      ? [note("No terminal pane to change folder in.")]
      : this.loading && !this.names.length
        ? [note("Loading…")]
        : this.error
          ? [rows[0] && rows[0].kind === "up" ? row(rows[0], 0) : null, note(this.error, t.blocked)].filter(Boolean)
          : rows.length
            ? rows.map(row)
            : [note(this.filter ? "No matching folders" : "No folders here")];
    if (this.lastAt !== this.at) { this.lastAt = this.at; this.scroll.scroll_to_item(this.at); }

    return v_flex()
      .id("path-picker")
      .track_focus(this.handle)
      .w_full()
      .max_h(380)
      .py(6)
      .gap(4)
      .bg(t.popover ?? t.background)
      .text_size(12.5)
      .on_key_down((e, cx) => {
        const k = e.key;
        if (k === "escape") return this.close();
        if (k === "down") this.at = (this.at + 1) % Math.max(1, rows.length);
        else if (k === "up") this.at = (this.at + rows.length - 1) % Math.max(1, rows.length);
        else if (k === "enter" && (e.modifiers.control || e.modifiers.platform)) this.choose(sel, cx, true);
        else if (k === "right" && !this.filter) this.browse(sel, cx);
        else if ((k === "left" || k === "backspace") && !this.filter) this.up(cx);
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(
        h_flex().mx(10).mt(2).gap(6).items_center().text_size(11).text_color(t.dim)
          .child(svg(ICON("folder")).size(12).flex_none())
          .child(div().flex_1().truncate().child(tilde(this.dir, home())))
          .child(div().flex_none().child(shell ? "Enter: cd · Ctrl+Enter: new tab" : "Enter: new tab here")),
      )
      .child(
        h_flex().mx(6).h(30).flex_none().px(8).gap(8).items_center().rounded(6).border_1().border_color(t.accent).bg(t.background)
          .child(svg(ICON("search")).size(13).text_color(t.dim))
          .child(Input.new(this.input).flex_1().h_full().text_size(12.5).text_color(t.foreground)),
      )
      .child(v_flex().id("pp-list").flex_1().min_h(0).track_scroll(this.scroll).overflow_y_scrollbar().children(items));
  }
}
