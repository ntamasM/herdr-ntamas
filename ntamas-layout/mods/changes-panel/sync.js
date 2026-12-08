// Generated copy of git-sync/mods/git-sync/sync.js. Don't edit.
// Pull / Push / Sync, used by this mod's dialog (main.js) and, as a generated copy
// (scripts/make-clones.mjs), by the Changes panel (changes-panel). Shows a bar above the commit box only when there
// is something to do: commits to pull, commits to push, or a branch with no
// upstream yet. Fetches in the background so "behind" stays true.
import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { exec, window } from "herdr";

const READ = ["--no-optional-locks", "-c", "core.fsmonitor=false"];
const CHECK_EVERY = 10000;
const FETCH_EVERY = 180000;
const NETWORK = 120000;

/** Pure: what the bar offers for a state. Exported for tests. */
export function syncAction(s) {
  if (!s || !s.branch) return null;
  if (!s.upstream) return s.remote ? { kind: "publish", label: "Publish branch", tip: `Push ${s.branch} to ${s.remote} and track it` } : null;
  if (s.behind && s.ahead) return { kind: "sync", label: `Sync ↓${s.behind} ↑${s.ahead}`, tip: `Pull ${s.behind} and push ${s.ahead} commit${s.ahead === 1 ? "" : "s"} (${s.upstream})` };
  if (s.behind) return { kind: "pull", label: `Pull ↓${s.behind}`, tip: `Pull ${s.behind} commit${s.behind === 1 ? "" : "s"} from ${s.upstream}` };
  if (s.ahead) return { kind: "push", label: `Push ↑${s.ahead}`, tip: `Push ${s.ahead} commit${s.ahead === 1 ? "" : "s"} to ${s.upstream}` };
  return null;
}

/** Pure: the git commands for an action. */
export function syncCommands(kind, s) {
  const pull = ["pull", "--no-edit", "--autostash"];
  if (kind === "pull") return [pull];
  if (kind === "push") return [["push"]];
  if (kind === "sync") return [pull, ["push"]];
  if (kind === "publish") return [["push", "-u", s.remote, s.branch]];
  return [];
}

const lastLine = (text) => String(text ?? "").trim().split(/\r?\n/).filter(Boolean).pop() ?? "";

export class Sync {
  constructor() {
    this.state = null;
    this.where = null;
    this.checking = false;
    this.checkedAt = 0;
    this.fetchedAt = 0;
    this.running = null;
    this.note = null;
    this.wasBusy = false;
  }

  /** Call from render: keeps the state fresh for the panel's folder. */
  tick(view, cx) {
    const where = view.root ? JSON.stringify([view.on ?? null, view.root]) : null;
    const now = Date.now();
    const committed = this.wasBusy && !view.busy;
    this.wasBusy = Boolean(view.busy);
    if (where !== this.where) {
      this.where = where; this.state = null; this.note = null; this.checkedAt = 0; this.fetchedAt = 0;
    }
    if (!where || this.checking || this.running) return;
    if (!committed && now - this.checkedAt < CHECK_EVERY) return;
    if (window()?.active === false && this.checkedAt) return;
    this.check(view.root, view.on ?? null, where, now - this.fetchedAt >= FETCH_EVERY, cx);
  }

  check(root, on, where, fetch, cx) {
    this.checking = true;
    this.checkedAt = Date.now();
    cx.spawn(async (cx) => {
      try {
        const git = (args, timeout) => exec("git", [...READ, ...args], { cwd: root, on, timeout });
        if (fetch) {
          this.fetchedAt = Date.now();
          const remotes = await git(["remote"]);
          if (remotes.code === 0 && remotes.stdout.trim()) await exec("git", ["fetch", "--quiet", "--prune"], { cwd: root, on, timeout: NETWORK });
        }
        const branch = await git(["symbolic-ref", "--quiet", "--short", "HEAD"]);
        if (branch.code !== 0) { if (this.where === where) this.state = null; return; } // detached
        const state = { branch: branch.stdout.trim(), upstream: null, remote: null, ahead: 0, behind: 0 };
        const up = await git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
        if (up.code === 0) {
          state.upstream = up.stdout.trim();
          const counts = await git(["rev-list", "--left-right", "--count", "HEAD...@{u}"]);
          if (counts.code === 0) {
            const [a, b] = counts.stdout.trim().split(/\s+/).map(Number);
            state.ahead = a || 0; state.behind = b || 0;
          }
        } else {
          const remotes = (await git(["remote"])).stdout.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
          state.remote = remotes.includes("origin") ? "origin" : remotes[0] ?? null;
        }
        if (this.where === where) this.state = state;
      } catch {
        // No git or the machine is gone: show nothing.
      } finally {
        this.checking = false;
        cx.notify();
      }
    });
  }

  act(view, kind, cx) {
    const s = this.state;
    if (!s || this.running || view.busy || !view.root) return;
    const root = view.root, on = view.on ?? null, where = this.where;
    this.running = kind; this.note = null; view.busy = true;
    cx.spawn(async (cx) => {
      try {
        for (const args of syncCommands(kind, s)) {
          const r = await exec("git", args, { cwd: root, on, timeout: NETWORK });
          if (r.code !== 0) throw new Error(lastLine(r.stderr) || lastLine(r.stdout) || `git ${args[0]} failed`);
        }
      } catch (e) {
        if (this.where === where) this.note = String(e.message ?? e);
      } finally {
        this.running = null; view.busy = false; this.wasBusy = false;
        this.check(root, on, where, false, cx);
        view.refresh(cx, true);
        cx.notify();
      }
    });
    cx.notify();
  }

  /** The bar, or null when there is nothing to pull, push or publish. */
  bar(view, t, cx) {
    const action = syncAction(this.state);
    if (!action && !this.running && !this.note) return null;
    const doing = { pull: "Pulling…", push: "Pushing…", sync: "Syncing…", publish: "Publishing…" }[this.running];
    const s = this.state;
    return h_flex().id("changes-sync").flex_none().px(10).pt(8).gap(8).items_center().text_size(11.5)
      .child(div().flex_1().min_w(0).truncate().text_color(this.note ? t.ansi1 : t.dim)
        .child(this.note ?? (s ? (s.upstream ? `${s.branch} → ${s.upstream}` : `${s.branch} has no upstream`) : "")))
      .when(Boolean(action) || Boolean(doing), (el) => el.child(
        div().id("changes-sync-run").h(26).px(10).flex_none().flex().items_center().gap(6).rounded(7)
          .border_1().border_color(t.border).text_color(doing ? t.dim : t.foreground)
          .when(!doing, (b) => b.cursor_pointer().hover((h) => h.bg(t.hover)).tooltip(action.tip)
            .on_click((_e, cx) => { cx.stop_propagation(); this.act(view, action.kind, cx); }))
          .child(doing ?? action.label)))
      .when(Boolean(this.note) && !doing, (el) => el.child(div().id("changes-sync-dismiss").flex_none().px(4).text_color(t.dim).cursor_pointer()
        .hover((h) => h.text_color(t.foreground)).tooltip("Dismiss")
        .on_click((_e, cx) => { cx.stop_propagation(); this.note = null; cx.notify(); }).child("×")));
  }
}
