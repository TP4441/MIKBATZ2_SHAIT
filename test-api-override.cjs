// Regression test for issue #4: a shared ?api= link must not redirect the
// app's sync/community/admin requests to an arbitrary server.
// Run from the repo root: node test-api-override.cjs
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const start = source.indexOf("function isLocalHostname");
const end = source.indexOf("function isCloudApiConfigured");
assert.ok(start >= 0 && end > start, "API-base resolver not found in app.js");
const resolver = source.slice(start, end);

const DEFAULT = "https://mikbatz2-api.mikbatz1-tal.workers.dev";
const KEY = "med_exam_cluster2_cloud_api_override_v1";

function resolve({ hostname = "tp4441.github.io", search = "", saved = null, globalBase } = {}) {
  const store = new Map(saved ? [[KEY, saved]] : []);
  const sandbox = {
    URL,
    URLSearchParams,
    window: {
      location: { hostname, search, pathname: "/MIKBATZ2_SHAIT/", hash: "" },
      CLOUD_API_BASE: globalBase,
    },
    sessionStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    history: { replaceState() {} },
    CLOUD_API_OVERRIDE_KEY: KEY,
    DEFAULT_CLOUD_API_BASE: DEFAULT,
  };
  vm.createContext(sandbox);
  vm.runInContext(resolver, sandbox);
  return { base: sandbox.resolveCloudApiBase(), saved: store.get(KEY) ?? null };
}

// Production: foreign overrides are ignored and never persisted.
assert.deepEqual(resolve({ search: "?api=https://example.invalid" }), { base: DEFAULT, saved: null });
assert.deepEqual(resolve({ search: "?api=https://evil.workers.dev" }), { base: DEFAULT, saved: null });
assert.deepEqual(resolve({ search: "?api=http://localhost:8787" }), { base: DEFAULT, saved: null });
assert.deepEqual(resolve({ saved: "https://example.invalid" }), { base: DEFAULT, saved: null });
assert.deepEqual(resolve({ globalBase: "https://example.invalid" }), { base: DEFAULT, saved: null });

// The official Worker and local development still work.
assert.equal(resolve({ search: `?api=${DEFAULT}/` }).base, DEFAULT);
assert.deepEqual(
  resolve({ hostname: "localhost", search: "?api=http://localhost:8787/" }),
  { base: "http://localhost:8787", saved: "http://localhost:8787" },
);
assert.equal(resolve({ hostname: "127.0.0.1", saved: "http://127.0.0.1:8787" }).base, "http://127.0.0.1:8787");

// No override at all falls back to the official Worker.
assert.equal(resolve().base, DEFAULT);

console.log("test-api-override: all assertions passed");
