import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readArrangement, applyArrangement, move, find, DEFAULT, sameArrangement, setPanelClosed, isClosed } from "../ntamas-layout/mods/panel-arrange/arrange.js";

const base = JSON.parse(readFileSync(new URL("../ntamas-layout/layouts/ntamas.json", import.meta.url), "utf8"));

const ids = (node) => (node.children ?? []).map((c) => c.id);

test("reads the shipped arrangement", () => {
  assert.ok(sameArrangement(readArrangement(base), DEFAULT));
});

test("moves Files & Changes under the terminals and back", () => {
  // The shipped panel starts closed (hidden by the tab bar).
  const arr = move(readArrangement(base), "panel", "bottom");
  const t = applyArrangement(base, arr);
  assert.deepEqual(ids(find(t, "sheet").node), ["center"]);
  assert.deepEqual(ids(find(t, "center").node), ["main", "panel"]);
  const panel = find(t, "panel").node;
  assert.deepEqual(ids(panel), ["panel-head", "panel-body"], "carries its own Files / Changes header");
  assert.equal(panel.hidden, undefined, "never hidden away from the right: it collapses instead");
  assert.equal(find(t, "panel-body").node.hidden, true);
  assert.equal(panel.size.px, 34);
  assert.ok(sameArrangement(readArrangement(t), arr));

  const open = setPanelClosed(t, false);
  assert.equal(find(open, "panel").node.size.px, 300);
  assert.equal(find(open, "panel-body").node.hidden, undefined);
  assert.equal(isClosed(find(open, "panel").node), false);

  const shut = setPanelClosed(open, true);
  assert.equal(find(shut, "panel").node.size.px, 34);
  const reopened = setPanelClosed(shut, false, { px: 410 });
  assert.equal(find(reopened, "panel").node.size.px, 410, "opens at the size it had");

  const back = applyArrangement(open, DEFAULT);
  assert.ok(sameArrangement(readArrangement(back), DEFAULT));
  const right = find(back, "panel").node;
  assert.deepEqual(ids(right), ["panel-body"], "the tab bar's buttons take over again");
  assert.equal(right.hidden, undefined, "open stays open");
  assert.equal(right.size.px, 368);
  assert.equal(find(applyArrangement(shut, DEFAULT), "panel").node.hidden, true, "closed stays closed");
});

test("left of the terminals a closed panel is a rail of header", () => {
  const t = applyArrangement(base, move(DEFAULT, "panel", "left"));
  const panel = find(t, "panel").node;
  assert.equal(panel.size.px, 44);
  assert.deepEqual(find(t, "panel-head").node.size, { weight: 1 });
  const open = setPanelClosed(t, false);
  assert.equal(find(open, "panel").node.size.px, 368);
  assert.deepEqual(find(open, "panel-head").node.size, { px: 34 });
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
