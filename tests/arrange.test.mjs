import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readArrangement, applyArrangement, move, find, DEFAULT, sameArrangement } from "../ntamas-layout/mods/panel-arrange/arrange.js";

const base = JSON.parse(readFileSync(new URL("../ntamas-layout/layouts/ntamas.json", import.meta.url), "utf8"));

const ids = (node) => (node.children ?? []).map((c) => c.id);

test("reads the shipped arrangement", () => {
  assert.ok(sameArrangement(readArrangement(base), DEFAULT));
});

test("moves Files & Changes under the terminals and back", () => {
  const arr = move(readArrangement(base), "panel", "bottom");
  const t = applyArrangement(base, arr);
  assert.deepEqual(ids(find(t, "sheet").node), ["center"]);
  assert.deepEqual(ids(find(t, "center").node), ["main", "panel"]);
  const panel = find(t, "panel").node;
  assert.equal(panel.size.px, 300);
  assert.ok(find(t, "panel-body"), "the stack the tab bar switches survives");
  assert.ok(sameArrangement(readArrangement(t), arr));
  const back = applyArrangement(t, DEFAULT);
  assert.ok(sameArrangement(readArrangement(back), DEFAULT));
  assert.equal(find(back, "panel").node.size.px, 368);
});

test("spaces to the right, agents left of the terminals, sidebar flipped", () => {
  let arr = move(readArrangement(base), "spaces", "right", 0);
  arr = move(arr, "agents", "left");
  arr = { ...arr, flip: true };
  const t = applyArrangement(base, arr);
  assert.deepEqual(ids(find(t, "sheet").node), ["agents", "center", "spaces", "panel"]);
  assert.equal(find(t, "sidebar-lists").node.hidden, true);
  assert.deepEqual(ids(t), ["work", "sidebar"]);
  assert.deepEqual(ids(find(t, "work-body").node), ["sheet-right-margin", "sheet", "sheet-left-margin"]);
  assert.ok(sameArrangement(readArrangement(t), arr));
  assert.equal(find(t, "spaces").node.content.props.part, "spaces", "block content untouched");
});

test("reordering inside one slot", () => {
  const arr = move(DEFAULT, "agents", "sidebar", 0);
  assert.deepEqual(arr.slots.sidebar, ["agents", "spaces"]);
  const same = move(DEFAULT, "spaces", "sidebar", 1);
  assert.deepEqual(same.slots.sidebar, ["spaces", "agents"]);
});

test("does not change its input and keeps layout options", () => {
  const before = JSON.stringify(base);
  const t = applyArrangement(base, move(DEFAULT, "panel", "left"));
  assert.equal(JSON.stringify(base), before);
  assert.deepEqual(t.options, base.options);
});
