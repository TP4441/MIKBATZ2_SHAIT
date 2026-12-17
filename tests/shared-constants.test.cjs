const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");

const shared = require("../shared-constants.js");
const root = join(__dirname, "..");
const appSource = readFileSync(join(root, "app.js"), "utf8");
const workerSource = readFileSync(join(root, "worker/src/index.js"), "utf8");
const indexSource = readFileSync(join(root, "index.html"), "utf8");

function extract(source, regex, label) {
  const match = source.match(regex);
  assert.ok(match, `could not find ${label}`);
  return match[1];
}

test("sync alphabet/regex match the worker copy exactly", () => {
  const workerAlphabet = extract(
    workerSource,
    /const SYNC_ALPHABET = "([^"]+)";/,
    "worker SYNC_ALPHABET"
  );
  const workerRegex = extract(
    workerSource,
    /const SYNC_CODE_REGEX = \/(\^[^/]+)\/;/,
    "worker SYNC_CODE_REGEX"
  );
  assert.equal(shared.SYNC_ALPHABET, workerAlphabet);
  assert.equal(shared.SYNC_CODE_REGEX.source, workerRegex);
});

test("problem type ids match worker VALID_PROBLEM_TYPES and app PROBLEM_TYPES", () => {
  const workerList = extract(
    workerSource,
    /const VALID_PROBLEM_TYPES = new Set\(\[([^\]]+)\]\);/,
    "worker VALID_PROBLEM_TYPES"
  );
  const workerIds = [...workerList.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...shared.PROBLEM_TYPE_IDS], workerIds);

  const appBlock = extract(
    appSource,
    /const PROBLEM_TYPES = \{([\s\S]*?)\n  \};/,
    "app PROBLEM_TYPES"
  );
  const appIds = [...appBlock.matchAll(/^\s{4}(\w+): \{/gm)].map((m) => m[1]);
  assert.deepEqual(appIds, [...shared.PROBLEM_TYPE_IDS]);
});

test("app.js consumes shared constants instead of redefining them", () => {
  assert.match(appSource, /window\.ExamSharedConstants/);
  assert.doesNotMatch(appSource, /const SYNC_ALPHABET = "/);
  assert.doesNotMatch(appSource, /const SYNC_CODE_REGEX = \//);
});

test("index.html loads shared-constants.js before app.js", () => {
  const sharedAt = indexSource.indexOf('src="shared-constants.js');
  const appAt = indexSource.indexOf('src="app.js');
  assert.ok(sharedAt >= 0, "shared-constants.js script tag missing");
  assert.ok(appAt > sharedAt, "shared-constants.js must load before app.js");
});

test("sync code shape: 12 chars from the alphabet, no ambiguous chars", () => {
  assert.equal(shared.SYNC_CODE_LENGTH, 12);
  assert.equal(new Set(shared.SYNC_ALPHABET).size, shared.SYNC_ALPHABET.length);
  for (const ambiguous of ["0", "O", "1", "I"]) {
    assert.ok(!shared.SYNC_ALPHABET.includes(ambiguous), ambiguous);
  }
  assert.ok(shared.SYNC_CODE_REGEX.test(shared.SYNC_ALPHABET.slice(0, 12)));
  assert.ok(!shared.SYNC_CODE_REGEX.test("SHORT"));
  assert.ok(!shared.SYNC_CODE_REGEX.test("23456789ABCDO")); // contains O
});
