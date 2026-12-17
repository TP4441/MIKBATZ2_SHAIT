#!/usr/bin/env node
"use strict";
/**
 * Lightweight HTTP smoke test: serve the repo root, fetch index.html and
 * every local script/style it references, and verify key markers exist.
 * No browser, no dependencies. Run: node scripts/smoke-http.cjs
 */
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
               ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
               ".ico": "image/x-icon", ".txt": "text/plain" };

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const filePath = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404); return res.end("not found");
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

async function get(base, p) {
  const res = await fetch(base + p);
  return { status: res.status, body: await res.text() };
}

async function main() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const failures = [];
  try {
    const home = await get(base, "/");
    if (home.status !== 200) failures.push(`GET / -> ${home.status}`);
    if (!home.body.includes("מקבץ 2")) failures.push("index.html missing expected title marker");
    if (!/dir="rtl"/.test(home.body)) failures.push('index.html missing dir="rtl"');

    const refs = [...home.body.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((u) => !/^(https?:|data:|#|mailto:)/i.test(u));
    for (const ref of refs) {
      const clean = "/" + ref.split(/[?#]/)[0].replace(/^\.?\//, "");
      const { status } = await get(base, clean);
      if (status !== 200) failures.push(`GET ${clean} (referenced by index.html) -> ${status}`);
    }
    console.log(`Smoke: index + ${refs.length} referenced assets checked`);
  } finally {
    server.close();
  }
  for (const f of failures) console.error(`FAIL ${f}`);
  if (failures.length > 0) process.exit(1);
  console.log("Smoke: OK");
}

main().catch((e) => { console.error(e); process.exit(1); });
