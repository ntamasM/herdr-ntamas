import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalize, createGroup, updateGroup, deleteGroup, moveGroup, assign, sortByGroup, entries, activeEntry, adoptNew, groupOf, nextColor,
} from "../space-groups/mods/space-groups/groups.js";

const row = (id, extra = {}) => ({ w: { id, active: false, ...extra }, tree: false });
const tree = (id) => ({ w: { id, active: false }, tree: true });

test("create, rename, recolor, reorder and delete", () => {
  let s = normalize(null);
  let r = createGroup(s, { name: "  Work ", spaces: ["a", "b"] });
  s = r.state;
  assert.equal(s.groups[0].name, "Work");
  assert.equal(groupOf(s, "a").id, r.id);
  assert.notEqual(nextColor(s), s.groups[0].color, "a new group gets an unused color");
  s = createGroup(s, { name: "", color: "#14b8a6" }).state;
  assert.equal(s.groups[1].name, "Group");
  s = updateGroup(s, r.id, { name: "Clients", color: "ansi1", folded: true });
  assert.deepEqual([s.groups[0].name, s.groups[0].color, s.groups[0].folded], ["Clients", "ansi1", true]);
  s = updateGroup(s, r.id, { name: "   " });
  assert.equal(s.groups[0].name, "Clients", "an empty name keeps the old one");
  s = moveGroup(s, r.id, 1);
  assert.equal(s.groups[1].id, r.id);
  assert.equal(moveGroup(s, r.id, 1), s, "can't move past the end");
  s = deleteGroup(s, r.id);
  assert.equal(s.groups.length, 1);
  assert.equal(groupOf(s, "a"), null, "its spaces stay, ungrouped");
});

test("normalize drops members of groups that are gone and bad entries", () => {
  const s = normalize({ groups: [{ id: "g1", name: "A" }, null, { name: "no id" }], member: { a: "g1", b: "g9" } });
  assert.equal(s.groups.length, 1);
  assert.deepEqual(s.member, { a: "g1" });
});

test("rows sort ungrouped first, then by group; worktrees stay under their checkout", () => {
  let s = createGroup(normalize(null), { name: "X", spaces: ["c"] }).state;
  s = createGroup(s, { name: "Y", spaces: ["a"] }).state;
  const rows = [row("a"), tree("a-wt"), row("b"), row("c"), row("d")];
  assert.deepEqual(sortByGroup(rows, s).map((r) => r.w.id), ["b", "d", "c", "a", "a-wt"]);
});

test("entries: headers, folding, empty groups and the active space", () => {
  let r = createGroup(normalize(null), { name: "X", spaces: ["b"] });
  let s = createGroup(r.state, { name: "Empty" }).state;
  const rows = [row("a"), row("b", { active: true }), tree("b-wt")];
  let list = entries(rows, s);
  assert.deepEqual(list.map((e) => e.head ? `#${e.head.name}:${e.count}` : e.row.w.id), ["a", "#X:1", "b", "b-wt", "#Empty:0"]);
  assert.equal(activeEntry(list), 2);
  assert.equal(entries(rows, s, false).some((e) => e.head?.name === "Empty"), false, "empty groups only in the local section");
  s = updateGroup(s, r.id, { folded: true });
  list = entries(rows, s);
  assert.deepEqual(list.map((e) => e.head ? `#${e.head.name}` : e.row.w.id), ["a", "#X", "#Empty"]);
  assert.equal(activeEntry(list), 1, "a folded group's header stands for its active space");
});

test("a space made from a group's + joins it", () => {
  const r = createGroup(normalize(null), { name: "X" });
  const pending = { group: r.id, known: ["a"], at: 1000 };
  assert.deepEqual(adoptNew(r.state, pending, ["a", "n"], 2000).member, { n: r.id });
  assert.equal(adoptNew(r.state, pending, ["a"], 2000), null, "nothing new yet");
  assert.equal(adoptNew(r.state, pending, ["a", "n"], 60000), null, "too late");
  assert.equal(assign(r.state, "n", null).member.n, undefined);
});
