#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 VCE Hub. Part of the /cas calculator: https://github.com/vcehub/cas
/**
 * "How do I…" check for the ClassPad page (features/cas/classpad/howto):
 *
 * - Every entry: a unique id, at least one way, every step of every way resolves against the live data the
 *   screens are built from (menus, soft keys, dialogs, toolbars, the launcher), the way's `inferred` flag is
 *   what the data says, and a command entry carries a syntax line.
 * - Every example, entry by entry in a fresh engine, through the same evaluateClassPad() the page uses: what
 *   the card shows is what the calculator gives.
 * - Search: each query in scripts/cas-howto-queries.json whose target exists in the ClassPad catalogue has it
 *   in the top 3. Targets the catalogue does not hold yet are skipped and counted. The bar is 95%.
 * - An entry's statWindow (the Statistics result window shown on its card) computes, and has every line it names.
 * - A list of the ways marked inferred.
 *
 *   node scripts/check-classpad-howto.mjs [--search-only] [--queries <file>] [--expect <file>] [--extra <entries.json>]
 *
 * --expect writes what each entry's Show me should leave on the page, for scripts/walk-classpad-howto.py.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { Worker } from "node:worker_threads";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
// One folder per run, so two checks at once do not clear each other's build.
const build = path.join(root, `node_modules/.cache/classpad-howto-build-${process.pid}`);
process.on("exit", () => rmSync(build, { recursive: true, force: true }));
rmSync(build, { recursive: true, force: true });
mkdirSync(build, { recursive: true });
const cfg = path.join(build, "tsconfig.json");
writeFileSync(
  cfg,
  JSON.stringify({
    extends: path.join(root, "tsconfig.json"),
    compilerOptions: {
      noEmit: false, incremental: false, plugins: [], module: "CommonJS", moduleResolution: "Node10", jsx: "react-jsx",
      outDir: path.join(build, "out"), rootDir: root, baseUrl: root, isolatedModules: false, skipLibCheck: true,
    },
    include: [],
    // next-env.d.ts declares the image modules that the screens import; those files are only reached through type imports.
    files: [path.join(root, "next-env.d.ts"), ...["engine/index.ts", "howto/entries/index.ts", "howto/paths.ts", "howto/search.ts", "howto/stat-example.ts"].map((f) => path.join(root, "features/cas/classpad", f))],
  }),
);
execFileSync(path.join(root, "node_modules/.bin/tsc"), ["-p", cfg], { stdio: "inherit" });
const out = path.join(build, "out/features/cas");
const require = createRequire(import.meta.url);
const { HOWTOS: CATALOGUE } = require(path.join(out, "classpad/howto/entries/index.js"));
const { statWindow } = require(path.join(out, "classpad/howto/stat-example.js"));
const { resolveStep, resolveWay, syntaxOf, typedName, landing } = require(path.join(out, "classpad/howto/paths.js"));
const { searchHowTo } = require(path.join(out, "classpad/howto/search.js"));
const searchOnly = process.argv.includes("--search-only");
const opt = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : null);
// --extra <file.json>: more entries (a JSON array of the same shape), checked as if they were in the catalogue, for entries still in draft.
const HOWTOS = [...CATALOGUE, ...(opt("--extra") ? JSON.parse(readFileSync(opt("--extra"), "utf8")) : [])];

let failed = 0;
let passed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed++;
  else {
    failed++;
    console.log(`FAIL  ${name}${detail ? `: ${detail}` : ""}`);
  }
};

// ------------------------------------------------------------ entries
const ids = new Set();
const inferredWays = [];
const DEFAULTS = { algebra: "Alg", number: "Standard", complex: "Real", angle: "Rad" };
for (const h of HOWTOS) {
  check(`${h.id} unique`, !ids.has(h.id));
  ids.add(h.id);
  // a reference list of keyboard shortcuts has no way: it is a list, with no Show me
  check(`${h.id} has a way`, h.ways.length > 0 || Boolean(h.shortcuts?.length));
  for (const [wi, w] of h.ways.entries()) {
    const tag = `${h.id} way ${wi + 1}`;
    check(`${tag} has steps`, w.steps.length > 0);
    let ok = true;
    for (const [si, s] of w.steps.entries()) {
      const r = resolveStep(s);
      if (!r) {
        ok = false;
        check(`${tag} step ${si + 1} (${s.kind})`, false, `does not resolve: ${JSON.stringify(s)}`);
      }
      // A raised exponent is typed as ^2 or ^-1; a longer one would leave the cursor inside it.
      if (s.kind === "type") check(`${tag} step ${si + 1} exponent`, !/\^(?!-?\d)/.test(s.text), `write the exponent as ^2 or ^-1: ${s.text}`);
    }
    if (ok) {
      const rw = resolveWay(w);
      check(`${tag} inferred flag`, Boolean(w.inferred) === rw.inferred, `the way says ${Boolean(w.inferred)}, the menu data says ${rw.inferred}`);
      if (rw.inferred) inferredWays.push(tag);
    }
  }
  const name = typedName(h);
  if (name) check(`${h.id} syntax`, Boolean(syntaxOf(h)), "the first way types a command: add a syntax line");
  if (h.statWindow) {
    const win = statWindow(h.statWindow);
    check(`${h.id} statWindow`, !("error" in win), "error" in win ? win.error : "");
  }
  check(`${h.id} words`, h.words.length > 0 && Boolean(h.title) && Boolean(h.when));
}

// ------------------------------------------------------------ examples
if (!searchOnly) {
  let worker;
  let next = 1;
  const spawn = () => {
    worker = new Worker(path.join(root, "scripts/classpad-parity-worker.mjs"), { workerData: { root, build: out }, stdout: true, stderr: true });
    return new Promise((res) => worker.once("message", () => res()));
  };
  const call = (msg, ms = 30000) => {
    const id = next++;
    return new Promise((resolve) => {
      const t = setTimeout(async () => {
        worker.removeAllListeners("message");
        await worker.terminate();
        await spawn();
        resolve({ hung: true });
      }, ms);
      const on = (m) => {
        if (m.id !== id) return;
        clearTimeout(t);
        worker.off("message", on);
        resolve(m);
      };
      worker.on("message", on);
      worker.postMessage({ ...msg, id });
    });
  };
  await spawn();
  for (const h of HOWTOS) {
    await call({ type: "restart" });
    let ans;
    for (const [i, e] of h.example.entries()) {
      if (!e.output) continue;
      const m = await call({ type: "eval", input: e.input, settings: { ...DEFAULTS, ...(e.settings ?? {}) }, ans });
      const res = m.hung ? { ok: false, error: { title: "Timeout", text: "no answer in 30 s" } } : m.res;
      const got = res.ok ? res.outputText : `error ${res.error.title}: ${res.error.text}`;
      if (res.ok) ans = res.output;
      check(`${h.id} example ${i + 1}`, got === e.output, `${e.input} gives ${got}, the card shows ${e.output}`);
    }
  }
  await worker.terminate();
}

// ------------------------------------------------------------ search
const queries = JSON.parse(readFileSync(opt("--queries") ?? path.join(root, "scripts/cas-howto-queries.json"), "utf8"));
let scored = 0;
let top3 = 0;
let top1 = 0;
let skipped = 0;
const misses = [];
for (const [q, want] of queries) {
  if (!ids.has(want)) {
    skipped++;
    continue;
  }
  scored++;
  const got = searchHowTo(HOWTOS, q).map((h) => h.id);
  if (got[0] === want) top1++;
  if (got.slice(0, 3).includes(want)) top3++;
  else misses.push(`  "${q}" → want ${want}, got ${got.slice(0, 3).join(", ") || "nothing"}`);
}
const rate = scored ? top3 / scored : 1;
console.log(`\nSearch: ${top3}/${scored} in the top 3 (${(rate * 100).toFixed(1)}%); ${skipped} queries skipped, their entries are not in the catalogue yet`);
if (misses.length) console.log(misses.join("\n"));
console.log(`First: ${top1}/${scored}`);
check("search top-3 rate ≥ 95%", rate >= 0.95);

console.log(`\nWays marked inferred: ${inferredWays.length ? "" : "none"}`);
for (const t of inferredWays) console.log(`  ${t}`);

// ------------------------------------------------------------ walk expectations
if (opt("--expect")) writeFileSync(opt("--expect"), JSON.stringify(HOWTOS.filter((h) => h.ways.length > 0).map(landing), null, 1));

console.log(`\n${HOWTOS.length} entries. ${passed} checks pass, ${failed} fail`);
process.exit(failed ? 1 : 0);
