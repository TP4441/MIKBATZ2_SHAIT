#!/usr/bin/env node
"use strict";
/** Compile-only syntax check for browser scripts (no execution). */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const files = fs.readdirSync(ROOT).filter((f) => f.endsWith(".js")).sort();

let failed = 0;
for (const file of files) {
  try {
    new vm.Script(fs.readFileSync(path.join(ROOT, file), "utf8"), { filename: file });
    console.log(`ok ${file}`);
  } catch (e) {
    failed += 1;
    console.error(`SYNTAX ERROR ${file}: ${e.message}`);
  }
}
// worker/src/index.js is ESM and is covered by importing it in the worker unit tests.
if (failed > 0) process.exit(1);
console.log(`Syntax: ${files.length} files OK`);
