// Path helpers for Windows (C:\..., \\server\share) and POSIX paths, plus the
// `cd` line each shell understands. Pure functions: no herdr imports.

export function isWindowsPath(p) {
  return /^[A-Za-z]:([\\/]|$)/.test(p ?? "") || /^\\\\/.test(p ?? "");
}

export function sep(p) {
  return isWindowsPath(p) ? "\\" : "/";
}

/** The root of a path: "C:\", "\\server\share\", or "/". */
export function root(p) {
  if (/^[A-Za-z]:/.test(p)) return p.slice(0, 2) + "\\";
  const unc = /^\\\\[^\\]+\\[^\\]+/.exec(p);
  if (unc) return unc[0] + "\\";
  return "/";
}

export function normalize(p) {
  if (!p) return p;
  if (isWindowsPath(p)) {
    let s = p.replace(/\//g, "\\");
    if (/^[a-z]:/.test(s)) s = s[0].toUpperCase() + s.slice(1);
    if (s.length > root(s).length) s = s.replace(/\\+$/, "");
    return s;
  }
  return p.length > 1 ? p.replace(/\/+$/, "") : p;
}

/** The parent folder, or null at a root. */
export function parent(p) {
  const s = normalize(p);
  const r = root(s);
  if (s.length <= r.length) return null;
  const i = s.lastIndexOf(sep(s));
  return i < r.length ? r : s.slice(0, i);
}

export function join(dir, name) {
  const s = normalize(dir);
  return s.endsWith(sep(s)) ? s + name : s + sep(s) + name;
}

/** "~" for the home folder and paths under it; compares Windows paths case-insensitively. */
export function tilde(p, home) {
  if (!p || !home) return p ?? "";
  const s = normalize(p);
  const h = normalize(home);
  const win = isWindowsPath(s);
  const eq = (a, b) => (win ? a.toLowerCase() === b.toLowerCase() : a === b);
  if (eq(s, h)) return "~";
  const pre = h + sep(h);
  return eq(s.slice(0, pre.length), pre) ? "~" + sep(s) + s.slice(pre.length) : s;
}

/** The shell family a program name belongs to. */
export function shellKind(program) {
  const n = `${program?.key ?? ""} ${program?.name ?? ""}`.toLowerCase();
  if (/pwsh|powershell/.test(n)) return "powershell";
  if (/\bcmd(\.exe)?\b/.test(n)) return "cmd";
  if (/nu(shell)?\b/.test(n) && !/menu/.test(n)) return "nu";
  return "posix";
}

/** The line that changes folder in that shell. */
export function cdLine(kind, path) {
  switch (kind) {
    case "powershell":
      return `Set-Location -LiteralPath '${path.replace(/'/g, "''")}'`;
    case "cmd":
      return `cd /d "${path}"`;
    case "nu":
      return `cd '${path.replace(/'/g, "")}'`;
    default:
      return `cd -- '${path.replace(/'/g, `'\\''`)}'`;
  }
}

/** Case-insensitive natural sort, folders starting with "." last. */
export function sortNames(names) {
  // QuickJS has no Intl: split into digit and text runs and compare those.
  const parts = (s) => s.toLowerCase().match(/\d+|\D+/g) ?? [];
  const cmp = (a, b) => {
    const x = parts(a), y = parts(b);
    for (let i = 0; i < Math.min(x.length, y.length); i++) {
      if (x[i] === y[i]) continue;
      const nx = /^\d/.test(x[i]), ny = /^\d/.test(y[i]);
      if (nx && ny) return Number(x[i]) - Number(y[i]) || x[i].length - y[i].length;
      return x[i] < y[i] ? -1 : 1;
    }
    return x.length - y.length || (a < b ? -1 : a > b ? 1 : 0);
  };
  return [...names].sort((a, b) => (a.startsWith(".") - b.startsWith(".")) || cmp(a, b));
}

/** Fuzzy-ish filter: every typed character in order, prefix and substring matches first. */
export function filterNames(names, query) {
  const q = query.trim().toLowerCase();
  if (!q) return names;
  const score = (n) => {
    const s = n.toLowerCase();
    if (s.startsWith(q)) return 0;
    if (s.includes(q)) return 1;
    let i = 0;
    for (const ch of s) if (ch === q[i]) i++;
    return i === q.length ? 2 : -1;
  };
  return names
    .map((n, i) => ({ n, i, s: score(n) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((x) => x.n);
}
