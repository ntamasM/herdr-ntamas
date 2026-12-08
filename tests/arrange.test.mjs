import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  readArrangement, applyArrangement, move, find, DEFAULT, sameArrangement,
  setClosed, readClosed, unitMode, isClosed,
} from "../ntamas-layout/mods/panel-arrange/arrange.js";

const base = JSON.parse(readFileSync(new URL("../ntamas-layout/layouts/ntamas.json", import.meta.url), "utf8"));
const ids = (node) => (node.children ?? []).map((c) => c.id);
const at = (t, id) => find(t, id).node;

test("the shipped layout is the default arrangement, Files and Changes closed and the right dock hidden", () => {
  assert.ok(sameArrangement(readArrangement(base), DEFAULT));
  assert.deepEqual(readClosed(base), { files: true, changes: true });
  assert.equal(unitMode(base, "files"), "tucked");
  assert.equal(at(base, "dock-right").hidden, true);
  assert.equal(at(base, "dock-left").hidden, true);
  assert.equal(find(base, "panel"), null, "no combined panel any more");
});

test("Files left, Changes under the terminals", () => {
  let arr = move(DEFAULT, "files", "left");
  arr = move(arr, "changes", "bottom");
  const t = applyArrangement(setClosed(setClosed(base, "files", false), "changes", false), arr);
  assert.deepEqual(ids(at(t, "sheet")), ["dock-left", "center", "dock-right"]);
  assert.deepEqual(ids(at(t, "dock-left")), ["files"]);
  assert.deepEqual(ids(at(t, "center")), ["main", "changes"]);
  assert.equal(at(t, "dock-right").hidden, true);
  assert.equal(at(t, "dock-left").size.px, 368);
  assert.equal(at(t, "changes").size.px, 300);
  assert.equal(at(t, "files").content.mod, "files-panel");
  assert.ok(sameArrangement(readArrangement(t), arr));
  assert.equal(unitMode(t, "files"), "full");
});

test("closing and opening one panel", () => {
  const arr = move(DEFAULT, "changes", "bottom");
  const open = applyArrangement(base, arr, { files: false, changes: false });
  const shut = setClosed(open, "changes", true);
  assert.ok(isClosed(at(shut, "changes")));
  assert.equal(unitMode(shut, "changes"), "strip");
  assert.equal(readClosed(shut).files, false, "the other one is left alone");
  const again = setClosed(shut, "changes", false);
  assert.equal(at(again, "changes").size.px, 300);
  // Files alone on the right, closed: the dock is hidden, keeping its width.
  const tucked = setClosed(again, "files", true);
  assert.equal(unitMode(tucked, "files"), "tucked");
  assert.equal(at(tucked, "dock-right").hidden, true);
  const back = setClosed(tucked, "files", false);
  assert.equal(at(back, "dock-right").hidden, undefined);
  assert.equal(at(back, "dock-right").size.px, 368);
  // Alone on the left, closed: a rail of icons.
  const left = setClosed(applyArrangement(back, move(readArrangement(back), "files", "left")), "files", true);
  assert.equal(unitMode(left, "files"), "rail");
  assert.equal(at(left, "dock-left").size.px, 44);
});

test("a dock with Spaces in it never becomes a rail", () => {
  const arr = move(DEFAULT, "spaces", "right", 0);
  const t = applyArrangement(base, arr);
  assert.equal(unitMode(t, "files"), "strip");
  assert.equal(at(t, "dock-right").size.px, 368);
  assert.deepEqual(at(t, "spaces").size, { weight: 1 });
});

test("upgrades the older combined Files & Changes panel", () => {
  const old = structuredClone(base);
  const right = at(old, "dock-right");
  const files = at(old, "files"), changes = at(old, "changes");
  right.children = [];
  right.hidden = true;
  at(old, "sidebar-lists").children.splice(1, 0, {
    id: "panel", type: "column", size: { px: 34 }, children: [
      { id: "panel-head", type: "block", content: { mod: "panel-arrange", props: { part: "head" } } },
      { id: "panel-body", type: "stack", active: "files", hidden: true, children: [
        { id: "files", type: "block", content: { mod: "files", props: { bare: true } } },
        { id: "changes", type: "block", content: { mod: "changes", props: { bare: true } } },
      ] },
    ],
  });
  old.options = { pane_gaps: { set: { 8: { panel: { padding: 0 } } } } };
  assert.ok(files && changes);
  const arr = readArrangement(old);
  assert.deepEqual(arr.slots.sidebar, ["spaces", "files", "changes", "agents"]);
  const t = applyArrangement(old, arr);
  assert.equal(find(t, "panel"), null);
  assert.equal(find(t, "panel-head"), null);
  assert.deepEqual(ids(at(t, "sidebar-lists")), ["spaces", "files", "changes", "agents"]);
  assert.equal(at(t, "changes").content.mod, "changes-panel");
  assert.deepEqual(readClosed(t), { files: true, changes: true });
  assert.deepEqual(t.options.pane_gaps.set[8], { "dock-left": { padding: 0 }, "dock-right": { padding: 0 } });
});

test("sidebar flip and reordering", () => {
  const t = applyArrangement(base, { ...move(DEFAULT, "agents", "sidebar", 0), flip: true });
  assert.deepEqual(ids(t), ["work", "sidebar"]);
  assert.deepEqual(ids(at(t, "work-body")), ["sheet-right-margin", "sheet", "sheet-left-margin"]);
  assert.deepEqual(ids(at(t, "sidebar-lists")), ["agents", "spaces"]);
  assert.deepEqual(move(DEFAULT, "spaces", "sidebar", 1).slots.sidebar, ["spaces", "agents"]);
});

test("does not change its input", () => {
  const before = JSON.stringify(base);
  applyArrangement(base, move(DEFAULT, "files", "left"), { files: false });
  assert.equal(JSON.stringify(base), before);
});

test("Files or Changes at the top of the right dock is lifted into the tab bar", async () => {
  const { liftedUnit } = await import("../ntamas-layout/mods/panel-arrange/arrange.js");
  const open = applyArrangement(base, DEFAULT, { files: false, changes: false });
  assert.equal(liftedUnit(open), "files");
  assert.equal(unitMode(open, "files"), "full");
  // Closed while lifted: no strip, its title stays in the tab bar.
  const shut = setClosed(open, "files", true);
  assert.equal(unitMode(shut, "files"), "lifted");
  assert.equal(at(shut, "files").size.px, 0);
  assert.equal(readClosed(shut).files, true);
  // Moved elsewhere it becomes a normal strip again.
  const moved = applyArrangement(shut, move(DEFAULT, "files", "bottom"));
  assert.equal(at(moved, "files").size.px, 34);
  assert.equal(liftedUnit(moved), "changes");
  // All closed (the dock is hidden) or Spaces on top: nothing lifted.
  assert.equal(liftedUnit(base), null);
  assert.equal(liftedUnit(applyArrangement(open, move(DEFAULT, "spaces", "right", 0))), null);
});
