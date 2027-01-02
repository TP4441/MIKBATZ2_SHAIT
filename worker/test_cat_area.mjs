#!/usr/bin/env node
// Cat area (stage B) Worker unit tests: equipped validation, opt-in/out,
// duplicate likes, search/sort, and no user_id leakage in public responses.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import {
  validateCatEquipped,
  validateCatLevel,
  catDisplayName,
  CAT_CATALOG_BY_SLOT,
  CAT_ITEM_MIN_LEVEL,
  handleAdminBlockUser,
  handleAdminCleanupUnusedUsers,
  handlePutMyCat,
  handlePutMyCatPoints,
  handleAdminSetCatPoints,
  handleAdminUsers,
  handleDeleteMyCat,
  handleListCats,
  handleLikeCat,
  fetchLeaderboardBaseEntries,
} from "./src/index.js";

console.log("Running cat area unit tests...");

// 1. Equipped validation
{
  const ok = validateCatEquipped({ hat: "hat-crown", coat: "coat-gold" });
  assert.equal(ok.ok, true);
  assert.equal(ok.equipped.hat, "hat-crown");
  assert.equal(ok.equipped.shirt, "shirt-none", "missing slots stay undressed");
  assert.equal(ok.equipped.character, "character-cat", "character defaults to Dr. Cat");
  assert.equal(ok.equipped.pet, "pet-none", "pet defaults to none");
  assert.equal(validateCatEquipped({ character: "character-dog", pet: "pet-kitten" }).ok, true,
    "dog character + kitten companion accepted");
  assert.equal(validateCatEquipped({ character: "character-panda", hat: "hat-beret", glasses: "glasses-cloud", coat: "coat-neon", bg: "bg-observatory", fx: "fx-butterflies" }).ok, true,
    "panda character + day-2 items accepted");
  assert.equal(validateCatEquipped({ character: "pet-dog" }).ok, false, "companion is not a character");
  assert.equal(validateCatEquipped({ hat: "coat-gold" }).ok, false, "item in wrong slot rejected");
  assert.equal(validateCatEquipped({ hat: "hat-nope" }).ok, false, "unknown item rejected");
  assert.equal(validateCatEquipped({ wings: "hat-crown" }).ok, false, "unknown slot rejected");
  assert.equal(validateCatEquipped(null).ok, false);
  assert.equal(validateCatEquipped(["hat-crown"]).ok, false);
  assert.equal(catDisplayName("  תפוח   אדום "), "תפוח אדום");
  assert.equal(catDisplayName("<script>"), "script", "angle brackets stripped");
  assert.equal(catDisplayName("x".repeat(64)).length, 40);
  assert.equal(catDisplayName("<>"), "דוקטור חתול");
  assert.equal(validateCatLevel(5), 5);
  assert.equal(validateCatLevel(0), null);
  assert.equal(validateCatLevel(999), null);
}
console.log("✓ cat validation checks OK");

// D1 shim over node:sqlite
function makeEnv() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const db = {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      const bound = (args) => ({
        all: async () => ({ results: stmt.all(...args) }),
        first: async () => stmt.get(...args) ?? null,
        run: async () => {
          const info = stmt.run(...args);
          return { meta: { changes: Number(info.changes) || 0 } };
        },
      });
      return {
        all: async () => ({ results: stmt.all() }),
        first: async () => stmt.get() ?? null,
        run: async () => {
          const info = stmt.run();
          return { meta: { changes: Number(info.changes) || 0 } };
        },
        bind: (...args) => bound(args),
      };
    },
  };
  db.batch = async (statements) => {
    sqlite.exec("BEGIN");
    try {
      const out = [];
      for (const statement of statements) out.push(await statement.run());
      sqlite.exec("COMMIT");
      return out;
    } catch (err) {
      sqlite.exec("ROLLBACK");
      throw err;
    }
  };
  return { env: { DB: db }, sqlite };
}

function req(method, path, { userId, secret, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (userId) headers["X-User-Id"] = userId;
  if (secret) headers["X-Client-Secret"] = secret;
  return new Request(`https://example.workers.dev${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const { env, sqlite } = makeEnv();
const alice = { userId: "u_alice", secret: "alice-secret-123" };
const bob = { userId: "u_bob", secret: "bob-secret-456" };

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function register(database, user, name) {
  database
    .prepare(
      `INSERT INTO identities (user_id, name, emoji, category, client_secret_hash, first_seen_at, last_seen_at)
       VALUES (?, ?, '🐱', '', ?, ?, ?)`
    )
    .run(user.userId, name, sha256(user.secret), Date.now(), Date.now());
}
const count = (database, table) => Number(database.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n);
const listCats = async (environment, query = "") =>
  (await handleListCats(req("GET", `/api/cats${query}`), environment, new URL(`https://x/api/cats${query}`))).json();

// 1b. An identity the server never saw cannot publish or like, and none is created.
{
  const res = await handlePutMyCat(
    req("PUT", "/api/cats/me", { ...alice, body: { visible: true, equipped: {}, level: 1, nickname: "מתחזה" } }),
    env
  );
  assert.equal(res.status, 404);
  const like = await handleLikeCat(req("POST", "/api/cats/cat_x/like", { userId: "u_ghost", secret: "ghost-secret" }), env, "cat_x");
  assert.equal(like.status, 404);
  assert.equal(count(sqlite, "identities"), 0, "cat endpoints must not create identities");
}
console.log("✓ unknown identity checks OK");
register(sqlite, alice, "תפוח");
register(sqlite, bob, "בננה");

// 2. Opt-in creates a public profile; response hides user_id
{
  const res = await handlePutMyCat(
    req("PUT", "/api/cats/me", {
      ...alice,
      body: { visible: true, equipped: { hat: "hat-santa" }, level: 3, nickname: "שם של מישהו אחר" },
    }),
    env
  );
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.cat.nickname, "תפוח");
  assert.equal(data.cat.emoji, "🐱", "the public cat carries the registered emoji");
  assert.equal(data.cat.equipped.hat, "hat-santa");
  assert.equal(data.cat.level, 3);
  assert.ok(data.cat.catId.startsWith("cat_"));
  assert.equal(JSON.stringify(data).includes("u_alice"), false, "user_id must not leak");
}
console.log("✓ cat opt-in checks OK");

// 3. Invalid equipped / level rejected server-side
{
  const bad = await handlePutMyCat(
    req("PUT", "/api/cats/me", { ...alice, body: { visible: true, equipped: { hat: "coat-gold" }, level: 3, nickname: "תפוח" } }),
    env
  );
  assert.equal(bad.status, 400);
  const badLevel = await handlePutMyCat(
    req("PUT", "/api/cats/me", { ...alice, body: { visible: true, equipped: {}, level: 999, nickname: "תפוח" } }),
    env
  );
  assert.equal(badLevel.status, 400);
  const noAuth = await handlePutMyCat(req("PUT", "/api/cats/me", { body: { visible: true, equipped: {}, level: 1 } }), env);
  assert.equal(noAuth.status, 403);
  const locked = await handlePutMyCat(
    req("PUT", "/api/cats/me", { ...alice, body: { visible: true, equipped: { hat: "hat-halo" }, level: 1 } }),
    env
  );
  assert.equal(locked.status, 400, "level 1 cannot wear a level 8 item");
  const wrongSecret = await handlePutMyCat(
    req("PUT", "/api/cats/me", { userId: alice.userId, secret: "not-the-secret", body: { visible: false } }),
    env
  );
  assert.equal(wrongSecret.status, 403);
}
console.log("✓ cat server-side validation checks OK");

// 4. Second cat + list search/sort, no user_id leakage
{
  const res = await handlePutMyCat(
    req("PUT", "/api/cats/me", {
      ...bob,
      body: { visible: true, equipped: { glasses: "glasses-sun" }, level: 7, nickname: "בננה", emoji: "🍌", category: "פירות" },
    }),
    env
  );
  assert.equal(res.status, 200);

  const listRes = await handleListCats(req("GET", "/api/cats?sort=level"), env, new URL("https://x/api/cats?sort=level"));
  const list = await listRes.json();
  assert.equal(list.cats.length, 2);
  assert.equal(list.cats[0].nickname, "בננה", "level sort puts level 7 first");
  assert.equal(JSON.stringify(list).includes("u_alice"), false);
  assert.equal(JSON.stringify(list).includes("u_bob"), false);

  const searchRes = await handleListCats(
    req("GET", "/api/cats?q=תפו"),
    env,
    new URL("https://x/api/cats?q=" + encodeURIComponent("תפו"))
  );
  const search = await searchRes.json();
  assert.equal(search.cats.length, 1);
  assert.equal(search.cats[0].nickname, "תפוח");

  const randomRes = await handleListCats(req("GET", "/api/cats?sort=random"), env, new URL("https://x/api/cats?sort=random"));
  assert.equal((await randomRes.json()).cats.length, 2);
}
console.log("✓ cat list/search/sort checks OK");

// 5. Likes: one per day, duplicates ignored, no self-like
{
  const list = await (await handleListCats(req("GET", "/api/cats"), env, new URL("https://x/api/cats"))).json();
  const banana = list.cats.find((c) => c.nickname === "בננה");
  const apple = list.cats.find((c) => c.nickname === "תפוח");

  const like1 = await (await handleLikeCat(req("POST", `/api/cats/${banana.catId}/like`, alice), env, banana.catId)).json();
  assert.equal(like1.likes, 1);
  assert.equal(like1.alreadyLiked, false);
  const like2 = await (await handleLikeCat(req("POST", `/api/cats/${banana.catId}/like`, alice), env, banana.catId)).json();
  assert.equal(like2.likes, 1, "duplicate like same day must not double-count");
  assert.equal(like2.alreadyLiked, true);

  const self = await handleLikeCat(req("POST", `/api/cats/${apple.catId}/like`, alice), env, apple.catId);
  assert.equal(self.status, 400, "self-like rejected");
  const missing = await handleLikeCat(req("POST", "/api/cats/cat_nope/like", alice), env, "cat_nope");
  assert.equal(missing.status, 404);
}
console.log("✓ cat like checks OK");

// 6. Opt-out deletes the profile (and its likes)
{
  const res = await handlePutMyCat(req("PUT", "/api/cats/me", { ...bob, body: { visible: false } }), env);
  assert.equal(res.status, 200);
  const list = await (await handleListCats(req("GET", "/api/cats"), env, new URL("https://x/api/cats"))).json();
  assert.equal(list.cats.length, 1);
  assert.equal(list.cats[0].nickname, "תפוח");
  const likesLeft = sqlite.prepare("SELECT COUNT(*) AS n FROM cat_likes").get();
  assert.equal(Number(likesLeft.n), 0, "likes of removed cat are deleted");

  const del = await handleDeleteMyCat(req("DELETE", "/api/cats/me", alice), env);
  assert.equal(del.status, 200);
  const empty = await (await handleListCats(req("GET", "/api/cats"), env, new URL("https://x/api/cats"))).json();
  assert.equal(empty.cats.length, 0);
}
console.log("✓ cat opt-out checks OK");

// 7. Removal is never rate limited
{
  const publish = () =>
    handlePutMyCat(req("PUT", "/api/cats/me", { ...alice, body: { visible: true, equipped: {}, level: 1 } }), env);
  let status = 200;
  for (let i = 0; i < 40 && status === 200; i += 1) status = (await publish()).status;
  assert.equal(status, 429, "publishing is rate limited");
  const off = await handlePutMyCat(req("PUT", "/api/cats/me", { ...alice, body: { visible: false } }), env);
  assert.equal(off.status, 200, "opt-out works while rate limited");
  assert.equal(count(sqlite, "cat_profiles"), 0);
}
console.log("✓ cat removal rate limit checks OK");

// 8. Renames follow identities; blocked users disappear; extreme paging is safe
{
  sqlite.exec("DELETE FROM cat_rate_limit");
  for (const user of [alice, bob]) {
    await handlePutMyCat(req("PUT", "/api/cats/me", { ...user, body: { visible: true, equipped: {}, level: 1 } }), env);
  }
  sqlite.prepare("UPDATE identities SET name = 'אגס' WHERE user_id = ?").run(alice.userId);
  let list = await listCats(env);
  assert.deepEqual(list.cats.map((c) => c.nickname).sort(), ["אגס", "בננה"]);

  const page = await listCats(env, "?limit=1");
  assert.equal(page.cats.length, 1);
  assert.equal(page.hasMore, true);
  const huge = await listCats(env, "?offset=1e400&limit=1e400");
  assert.equal(huge.ok, true);
  assert.equal(huge.cats.length, 0);

  const pear = list.cats.find((c) => c.nickname === "אגס");
  const banana = list.cats.find((c) => c.nickname === "בננה");
  await handleLikeCat(req("POST", `/api/cats/${pear.catId}/like`, bob), env, pear.catId);

  sqlite.prepare("UPDATE identities SET blocked = 1 WHERE user_id = ?").run(bob.userId);
  list = await listCats(env);
  assert.deepEqual(list.cats.map((c) => c.nickname), ["אגס"], "blocked user is hidden");
  const likeBlocked = await handleLikeCat(req("POST", `/api/cats/${banana.catId}/like`, alice), env, banana.catId);
  assert.equal(likeBlocked.status, 404);

  // Admin block with content purge removes the cat and the likes it gave.
  const res = await handleAdminBlockUser(
    req("POST", "/api/admin/users/u_bob/block", { body: { purgeContent: true } }),
    env,
    bob.userId
  );
  assert.equal(res.status, 200);
  assert.equal(count(sqlite, "cat_profiles"), 1);
  assert.equal(count(sqlite, "cat_likes"), 0);
  assert.equal((await listCats(env)).cats[0].likes, 0, "likes_count recomputed");
}
console.log("✓ cat rename/block/paging checks OK");

// 9. Unused-identity cleanup leaves no orphan cat
{
  sqlite.prepare("UPDATE identities SET first_seen_at = 0, last_seen_at = 0 WHERE user_id = ?").run(alice.userId);
  const res = await handleAdminCleanupUnusedUsers(req("POST", "/api/admin/cleanup", { body: {} }), env);
  assert.equal(res.status, 200);
  assert.equal(count(sqlite, "cat_profiles"), 0);
}
console.log("✓ cat cleanup checks OK");

// 10. Server catalog and levels match the client catalog
{
  const cosmetics = createRequire(import.meta.url)("../cat-cosmetics.js");
  const bySlot = {};
  const levels = {};
  for (const entry of cosmetics.CATALOG) {
    (bySlot[entry.slot] ||= []).push(entry.id);
    if (entry.level > 1) levels[entry.id] = entry.level;
  }
  assert.deepEqual(CAT_CATALOG_BY_SLOT, bySlot);
  assert.deepEqual(CAT_ITEM_MIN_LEVEL, levels);
}
console.log("✓ cat catalog parity OK");

// 11. Long Hebrew search works; re-sending an unchanged cat keeps its timestamp
{
  const carol = { userId: "u_carol", secret: "carol-secret-789" };
  const long = "חתולה ארוכה מאוד עם כינוי ארוך";
  register(sqlite, carol, long);
  const publish = () =>
    handlePutMyCat(req("PUT", "/api/cats/me", { ...carol, body: { visible: true, equipped: {}, level: 1 } }), env);
  await publish();
  sqlite.prepare("UPDATE cat_profiles SET updated_at = 1000 WHERE user_id = ?").run(carol.userId);
  await publish();
  const found = await listCats(env, `?q=${encodeURIComponent(long)}`);
  assert.equal(found.cats.length, 1);
  assert.equal(found.cats[0].updatedAt, 1000);
  assert.equal((await listCats(env, `?q=${encodeURIComponent("100%_")}`)).cats.length, 0);
}
console.log("✓ cat long search and timestamp checks OK");

// 11b. Online-only filter returns only active identities (plus verified viewer), without leaking last_seen_at
{
  const { env, sqlite } = makeEnv();
  const activeUser = { userId: "u_online", secret: "online-secret-1" };
  const offlineUser = { userId: "u_offline", secret: "offline-secret-2" };
  const blockedOnline = { userId: "u_blocked_on", secret: "blocked-secret-3" };
  register(sqlite, activeUser, "זמין");
  register(sqlite, offlineUser, "מנותק");
  register(sqlite, blockedOnline, "חסום");
  sqlite.prepare("UPDATE identities SET last_seen_at = ? WHERE user_id = ?").run(Date.now() - 20 * 60 * 1000, offlineUser.userId);
  sqlite.prepare("UPDATE identities SET blocked = 1 WHERE user_id = ?").run(blockedOnline.userId);
  for (const user of [activeUser, offlineUser]) {
    await handlePutMyCat(req("PUT", "/api/cats/me", { ...user, body: { visible: true, equipped: {}, level: 2 } }), env);
  }
  sqlite.prepare("INSERT INTO cat_profiles (user_id, cat_id, equipped_json, level, created_at, updated_at) VALUES (?, 'cat_blk', '{}', 1, 1, 1)")
    .run(blockedOnline.userId);
  // Reset offline user's last_seen_at after handlePutMyCat touched presence
  sqlite.prepare("UPDATE identities SET last_seen_at = ? WHERE user_id = ?").run(Date.now() - 20 * 60 * 1000, offlineUser.userId);

  const allList = await listCats(env);
  assert.equal(allList.onlineOnly, false);
  assert.equal(allList.cats.length, 2, "legacy call without online=1 still returns all visible cats");

  const onlineGet = await listCats(env, "?online=1");
  assert.equal(onlineGet.onlineOnly, true);
  assert.deepEqual(onlineGet.cats.map((c) => c.nickname), ["זמין"]);
  assert.equal("lastSeenAt" in onlineGet.cats[0], false, "lastSeenAt must not leak");
  assert.equal(JSON.stringify(onlineGet).includes("u_online"), false, "user_id must not leak");

  const onlinePost = await (await handleListCats(
    req("POST", "/api/cats/list", { body: { online: true, sort: "level" } }),
    env,
    new URL("https://x/api/cats/list")
  )).json();
  assert.equal(onlinePost.onlineOnly, true);
  assert.deepEqual(onlinePost.cats.map((c) => c.nickname), ["זמין"]);

  // Verified active viewer whose last_seen_at is stale still sees their own cat as isMine
  const viewerGet = await (await handleListCats(
    req("GET", "/api/cats?online=1", offlineUser),
    env,
    new URL("https://x/api/cats?online=1")
  )).json();
  assert.deepEqual(viewerGet.cats.map((c) => c.nickname).sort(), ["זמין", "מנותק"]);
  assert.equal(viewerGet.cats.find((c) => c.nickname === "מנותק").isMine, true);
}
console.log("✓ cat online-only filter checks OK");

// Admin-visible points: report, admin correction, applied once, removal.
{
  const { env, sqlite } = makeEnv();
  register(sqlite, { userId: "u-points", secret: "secret-p" }, "תפוח");
  const report = async (points, lifetime, applied, secret = "secret-p") => {
    const res = await handlePutMyCatPoints(
      req("PUT", "/api/cats/points", { userId: "u-points", secret, body: { points, lifetime, applied } }), env);
    return { status: res.status, body: await res.json() };
  };
  const setPoints = (userId, points) =>
    handleAdminSetCatPoints(req("POST", "/x", { body: { points } }), env, userId);
  const listed = async () => {
    const res = await handleAdminUsers(env);
    return (await res.json()).users.find((u) => u.userId === "u-points");
  };

  assert.equal((await setPoints("u-points", 5)).status, 404, "nothing to correct before a report");
  assert.equal((await listed()).catPoints, null);
  assert.equal((await report(40, 90, 0, "wrong")).status >= 400, true, "bad secret rejected");
  assert.equal((await report(-1, 90, 0)).status, 400);
  assert.equal((await report(1.5, 90, 0)).status, 400);
  assert.deepEqual((await report(40, 90, 0)).body, { ok: true, adjustTotal: 0 });
  assert.equal((await listed()).catPoints, 40);

  assert.equal((await setPoints("u-points", 100)).status, 200);
  assert.equal((await setPoints("u-points", -3)).status, 400);
  let user = await listed();
  assert.equal(user.catPoints, 100);
  assert.equal(user.catLifetime, 150);
  assert.equal(user.catPointsPending, true);
  assert.equal((await report(40, 90, 0)).body.adjustTotal, 60, "device gets the correction");
  assert.equal((await report(100, 150, 60)).body.adjustTotal, 60);
  user = await listed();
  assert.equal(user.catPoints, 100);
  assert.equal(user.catPointsPending, false, "applied once");

  await setPoints("u-points", 0);
  assert.equal((await report(100, 150, 60)).body.adjustTotal, -40, "corrections can lower the balance");
}
console.log("✓ cat points admin checks OK");

{
  const { env, sqlite } = makeEnv();
  register(sqlite, { userId: "u-gone", secret: "secret-g" }, "אגס");
  await handlePutMyCatPoints(
    req("PUT", "/api/cats/points", { userId: "u-gone", secret: "secret-g", body: { points: 1, lifetime: 1, applied: 0 } }), env);
  assert.equal(count(sqlite, "cat_points"), 1);
  await handleAdminBlockUser(req("POST", "/x", { body: { purgeContent: true } }), env, "u-gone");
  assert.equal(count(sqlite, "cat_points"), 0, "points are removed with the account content");
}
console.log("✓ cat points removal checks OK");

// Leaderboard returns cat avatar/level only for opt-in public profiles, never for opt-out.
{
  const { env, sqlite } = makeEnv();
  const optedIn = { userId: "u-cat-on", secret: "secret-on" };
  const optedOut = { userId: "u-cat-off", secret: "secret-off" };
  register(sqlite, optedIn, "תפוח");
  register(sqlite, optedOut, "תות");
  const now = Date.now();
  sqlite.prepare("INSERT INTO user_progress (user_id, progress_json, updated_at, version) VALUES (?, ?, ?, 1)")
    .run(optedIn.userId, JSON.stringify({ attempts: { q1: { isCorrect: true }, q2: { isCorrect: false } } }), now);
  sqlite.prepare("INSERT INTO user_progress (user_id, progress_json, updated_at, version) VALUES (?, ?, ?, 1)")
    .run(optedOut.userId, JSON.stringify({ attempts: { q1: { isCorrect: true } } }), now);
  await handlePutMyCat(
    req("PUT", "/api/cats/me", { ...optedIn, body: { visible: true, equipped: { hat: "hat-santa" }, level: 4 } }),
    env
  );
  await handlePutMyCat(
    req("PUT", "/api/cats/me", { ...optedOut, body: { visible: false } }),
    env
  );

  const entries = await fetchLeaderboardBaseEntries(env.DB);
  const onEntry = entries.find((e) => e.userId === optedIn.userId);
  const offEntry = entries.find((e) => e.userId === optedOut.userId);
  assert.ok(onEntry?.cat, "opt-in user exposes cat on leaderboard");
  assert.equal(onEntry.cat.level, 4);
  assert.equal(onEntry.cat.equipped.hat, "hat-santa");
  assert.equal(offEntry?.cat, null, "opt-out user never exposes cat on leaderboard");

  // Fallback when cat_profiles table is absent (pre-0015 DB)
  sqlite.exec("DROP TABLE cat_profiles");
  const fallbackEntries = await fetchLeaderboardBaseEntries(env.DB);
  assert.equal(fallbackEntries.length, 2);
  assert.equal(fallbackEntries.find((e) => e.userId === optedIn.userId)?.cat, null);
}
console.log("✓ leaderboard opt-in cat privacy checks OK");

console.log("All cat area unit tests passed.");
