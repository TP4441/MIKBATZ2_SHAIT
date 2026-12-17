// Issue #4 regression tests: user/AI content must render as text, the CSP
// must stay in place, and the admin token lifetime must stay short.
// Run from the repo root: node --test tests/security-rendering.test.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const { renderSafeMarkdown } = require("../medgemma-chat.js");

const appSource = fs.readFileSync(path.join(__dirname, "../app.js"), "utf8");
const indexSource = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
const workerSource = fs.readFileSync(path.join(__dirname, "../worker/src/index.js"), "utf8");

test("AI markdown renders XSS payloads as inert text", () => {
  const payloads = [
    "<script>alert(1)</script>",
    '<img src=x onerror="alert(1)">',
    "[click](javascript:alert(1))",
    '<a href="javascript:alert(1)">x</a>',
    "**bold** <svg onload=alert(1)>",
  ];
  for (const payload of payloads) {
    const html = renderSafeMarkdown(payload);
    assert.doesNotMatch(html, /<script/i, payload);
    assert.doesNotMatch(html, /<img/i, payload);
    assert.doesNotMatch(html, /<svg/i, payload);
    assert.doesNotMatch(html, /href\s*=\s*["']?\s*javascript:/i, payload);
    assert.doesNotMatch(html, /\son\w+\s*=/i, payload);
  }
});

test("community notes render through text nodes, not innerHTML", () => {
  const start = appSource.indexOf("function renderFormattedNoteText");
  const end = appSource.indexOf("function applyNoteTextFormat");
  assert.ok(start >= 0 && end > start, "renderFormattedNoteText not found");
  const fn = appSource.slice(start, end);
  assert.match(fn, /createTextNode/);
  assert.doesNotMatch(fn, /innerHTML/);
});

test("note image extension is allowlisted", () => {
  assert.match(appSource, /\["webp", "jpg", "jpeg", "png", "gif"\]\.includes\(rawExt\)/);
});

test("index.html ships a CSP that blocks inline/external scripts", () => {
  const match = indexSource.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(match, "CSP meta tag missing");
  const csp = match[1];
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.match(csp, /connect-src[^;]*mikbatz2-api\.mikbatz1-tal\.workers\.dev/);
  assert.doesNotMatch(csp, /connect-src[^;]*\*/);
});

test("admin token lifetime is at most 24 hours", () => {
  const match = workerSource.match(/const TOKEN_TTL_MS = ([^;]+);/);
  assert.ok(match, "TOKEN_TTL_MS not found");
  // Evaluate only the numeric arithmetic expression from our own source.
  assert.match(match[1], /^[\d\s*]+$/);
  const ttl = Function(`"use strict"; return (${match[1]});`)();
  assert.ok(ttl > 0 && ttl <= 24 * 60 * 60 * 1000, `TOKEN_TTL_MS=${ttl}`);
});
