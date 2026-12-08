import { test } from "node:test";
import assert from "node:assert/strict";
import { parent, join, tilde, normalize, cdLine, quietCdLine, shellKind, sortNames, filterNames } from "../path-picker/mods/path-picker/paths.js";

test("windows paths", () => {
  assert.equal(parent("C:\\Users\\x"), "C:\\Users");
  assert.equal(parent("C:\\Users"), "C:\\");
  assert.equal(parent("C:\\"), null);
  assert.equal(parent("\\\\srv\\share\\a"), "\\\\srv\\share\\");
  assert.equal(join("C:\\", "Users"), "C:\\Users");
  assert.equal(normalize("c:/a/b/"), "C:\\a\\b");
  assert.equal(tilde("C:\\users\\ntamas\\desktop", "C:\\Users\\Ntamas"), "~\\desktop");
});

test("posix paths", () => {
  assert.equal(parent("/home/a"), "/home");
  assert.equal(parent("/home"), "/");
  assert.equal(parent("/"), null);
  assert.equal(join("/", "etc"), "/etc");
  assert.equal(tilde("/home/a/src", "/home/a"), "~/src");
});

test("cd lines quote safely", () => {
  assert.equal(cdLine("powershell", "C:\\a'b [x]"), "Set-Location -LiteralPath 'C:\\a''b [x]'");
  assert.equal(cdLine("cmd", "C:\\a b"), 'cd /d "C:\\a b"');
  assert.equal(cdLine("posix", "/a'b"), "cd -- '/a'\\''b'");
  assert.equal(shellKind({ key: "shell", name: "powershell.exe" }), "powershell");
  assert.equal(shellKind({ key: "shell", name: "pwsh" }), "powershell");
  assert.equal(shellKind({ key: "shell", name: "cmd.exe" }), "cmd");
  assert.equal(shellKind({ key: "shell", name: "zsh" }), "posix");
});

test("sort and filter", () => {
  assert.deepEqual(sortNames(["b10", "B2", ".git", "app", "Context"]), ["app", "B2", "b10", "Context", ".git"]);
  assert.deepEqual(filterNames(["Context", "Plans", "app"], "pn"), ["Plans"]);
  assert.deepEqual(filterNames(["Context", "Plans", "app"], "a"), ["app", "Plans"]);
});

test("quiet cd lines embed their own length and keep quoting", () => {
  for (const kind of ["powershell", "posix"]) {
    const line = quietCdLine(kind, "/tmp/it's here");
    const n = Number(/\+(\d+)/.exec(line)?.[1] ?? /12 \+ (\d+)/.exec(line)?.[1]);
    assert.equal(n, line.length, kind);
  }
  assert.ok(quietCdLine("powershell", "C:\\a'b").includes("-LiteralPath 'C:\\a''b' -ea Stop"));
  assert.equal(quietCdLine("cmd", "C:\\a"), cdLine("cmd", "C:\\a"));
});
