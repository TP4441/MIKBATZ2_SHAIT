import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { persistProgress } from "./src/index.js";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec("CREATE TABLE user_progress (user_id TEXT PRIMARY KEY, progress_json TEXT, updated_at INTEGER, version INTEGER)");
const db = {
  prepare(sql) {
    const statement = sqlite.prepare(sql);
    return {
      bind(...args) {
        return {
          first: async () => statement.get(...args),
          run: async () => ({ meta: statement.run(...args) }),
        };
      },
    };
  },
};
const answer = (key) => ({ attempts: { [key]: { selected: 1, ts: 100, isCorrect: true } } });
for (const seeded of [false, true]) {
  const id = String(seeded);
  const save = (key, replace = false) => persistProgress(db, id, null, answer(key), replace);
  if (seeded) await save("old");
  // Awaiting first() lets both calls read the same row before either writes.
  const responses = await Promise.all([save("a"), save("b")]);
  for (const response of responses) assert.equal(response.status, 200);
  const read = () => sqlite.prepare("SELECT * FROM user_progress WHERE user_id = ?").get(id);
  const keys = () => Object.keys(JSON.parse(read().progress_json).attempts).sort();
  assert.deepEqual(keys(), seeded ? ["a", "b", "old"] : ["a", "b"]);
  assert.equal(read().version, seeded ? 3 : 2);
  const retry = await (await save("a")).json();
  assert.equal(retry.unchanged, true);
  await save("new", true);
  assert.deepEqual(keys(), ["new"]);
}
// The size limit counts UTF-8 bytes: Hebrew passes a character count but not D1's row limit.
const cards = (count) => ({
  customFlashcards: Object.fromEntries(Array.from({ length: count }, (_, i) => {
    const text = "א".repeat(2000);
    return [`cfc_${i}`, { id: `cfc_${i}`, front: text, back: text, createdAt: 1, updatedAt: i + 1 }];
  })),
});
assert.equal((await persistProgress(db, "hebrew", null, cards(200), false)).status, 200);
assert.ok(JSON.stringify(cards(300)).length < 1500 * 1024);
assert.equal((await persistProgress(db, "hebrew", null, cards(300), false)).status, 413);
assert.equal(Object.keys(JSON.parse(sqlite.prepare("SELECT progress_json FROM user_progress WHERE user_id = 'hebrew'").get().progress_json).customFlashcards).length, 200);
sqlite.close();
console.log("Concurrent progress inserts, updates, retries and replacement passed.");
