#!/usr/bin/env node
"use strict";
/** Run a command, echo its output, and on failure emit a GitHub Actions
 * ::error:: annotation with the last lines so the failure is visible
 * in the Checks tab without opening the full log. */
const { spawnSync } = require("node:child_process");
const [cmd, ...args] = process.argv.slice(2);
if (!cmd) { console.error("usage: ci-run.cjs <cmd> [args...]"); process.exit(2); }
const res = spawnSync(cmd, args, { encoding: "utf8" });
if (res.stdout) process.stdout.write(res.stdout);
if (res.stderr) process.stderr.write(res.stderr);
const code = res.status ?? 1;
if (code !== 0) {
  const tail = ((res.stdout || "") + "\n" + (res.stderr || ""))
    .split("\n").filter(Boolean).slice(-25).join("%0A");
  console.log(`::error title=${cmd} ${args.join(" ")} failed::${tail}`);
}
process.exit(code);
