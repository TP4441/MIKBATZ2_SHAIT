#!/usr/bin/env node
// Reports the initial-load weight implied by index.html: every local
// <script src> and stylesheet <link> is counted; lazy modules are listed
// separately so before/after comparisons stay honest.
// Usage: node tools/measure-load.mjs
import { readFileSync, statSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "index.html"), "utf8");

const LAZY = [
  "qr.js",
  "drawboard.js",
  "export.js",
  "medgemma-skills.js",
  "medgemma-chat.js",
  "quotes-ticker.js",
];

const refs = new Set();
for (const match of html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)) {
  const url = match[1];
  if (/^(https?:)?\/\//.test(url)) continue;
  refs.add(url.split("?")[0]);
}

function report(title, files) {
  let raw = 0;
  let gz = 0;
  console.log(`\n${title}`);
  for (const file of files) {
    const path = join(root, file);
    if (!existsSync(path)) {
      console.log(`  MISSING  ${file}`);
      continue;
    }
    const buf = readFileSync(path);
    const size = statSync(path).size;
    const gzSize = gzipSync(buf).length;
    raw += size;
    gz += gzSize;
    console.log(
      `  ${String(size).padStart(9)}  gz ${String(gzSize).padStart(8)}  ${file}`,
    );
  }
  console.log(`  TOTAL raw ${raw}  gzip ${gz}`);
  return { raw, gz };
}

const initial = [...refs].filter((f) => !LAZY.includes(f));
const lazyPresent = LAZY.filter((f) => refs.has(f));
const lazyDeferred = LAZY.filter((f) => !refs.has(f));

report("Initial load (from index.html tags)", initial);
if (lazyPresent.length) report("WARNING: lazy modules still in index.html", lazyPresent);
report("Lazy modules (loaded on intent/idle)", lazyDeferred);
