import { test } from "node:test";
import assert from "node:assert/strict";

// sync.js imports gpui-kit/herdr, which only exist inside Herdr: stub them.
import { register } from "node:module";
register("data:text/javascript," + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (["gpui-kit", "gpui-base", "herdr"].includes(spec)) return { url: "data:text/javascript,export const div=0,h_flex=0,exec=0,window=0;", shortCircuit: true };
  return next(spec, ctx);
}`));
const { syncAction, syncCommands } = await import("../ntamas-layout/mods/panel-arrange/sync.js");

const s = (o) => ({ branch: "main", upstream: "origin/main", remote: null, ahead: 0, behind: 0, ...o });

test("nothing to do: no bar", () => {
  assert.equal(syncAction(s({})), null);
  assert.equal(syncAction(null), null);
  assert.equal(syncAction(s({ upstream: null, remote: null })), null, "no remote at all");
});

test("pull, push, sync and publish", () => {
  assert.equal(syncAction(s({ behind: 2 })).kind, "pull");
  assert.equal(syncAction(s({ behind: 2 })).label, "Pull ↓2");
  assert.equal(syncAction(s({ ahead: 1 })).label, "Push ↑1");
  assert.equal(syncAction(s({ ahead: 1, behind: 3 })).label, "Sync ↓3 ↑1");
  const pub = syncAction(s({ upstream: null, remote: "origin", branch: "feature" }));
  assert.equal(pub.kind, "publish");
  assert.deepEqual(syncCommands("publish", s({ upstream: null, remote: "origin", branch: "feature" })), [["push", "-u", "origin", "feature"]]);
  assert.deepEqual(syncCommands("sync", s({})), [["pull", "--no-edit", "--autostash"], ["push"]]);
});
