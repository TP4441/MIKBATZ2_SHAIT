"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");

test("what's new popup images exist and match the edition id", () => {
  const id = read("app.js").match(/WHATS_NEW_ID = "([^"]+)"/)[1];
  const html = read("index.html");
  for (const name of ["desktop", "mobile"]) {
    const file = `assets/whats-new/${id}-${name}.webp`;
    assert.ok(html.includes(file), `${file} referenced in index.html`);
    assert.ok(fs.existsSync(path.join(ROOT, file)), `${file} exists`);
  }
  assert.ok(read("tools/render-whats-new.py").includes(`RELEASE = "${id}"`));
});

test("what's new page is noindex and its local images exist", () => {
  const page = read("whats-new.html");
  assert.match(page, /name="robots" content="noindex, nofollow"/);
  for (const [, src] of page.matchAll(/<img[^>]+src="([^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(ROOT, src)), `${src} exists`);
  }
});

test("what's new popup source is noindex and its local images exist", () => {
  const board = read("tools/whats-new-popup.html");
  assert.match(board, /name="robots" content="noindex, nofollow"/);
  for (const [, src] of board.matchAll(/<img[^>]+src="([^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(ROOT, "tools", src)), `${src} exists`);
  }
});
