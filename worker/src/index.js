const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (issue #4: limit leaked-token window)
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const RATE_LIMIT_LOCK_MS = 10 * 60 * 1000; // 10 minutes
const SYNC_RATE_LIMIT_MAX_ATTEMPTS = 10;
const SYNC_RATE_LIMIT_LOCK_MS = 10 * 60 * 1000; // 10 minutes
const SYNC_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const SYNC_CODE_REGEX = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/;
const MAX_PROGRESS_JSON_BYTES = 1900000; // UTF-8 bytes; D1 rejects rows above 2,000,000
const MAX_FEEDBACK_CHARS = 500;
const VALID_PROBLEM_TYPES = new Set(["question_issue", "distractor_issue", "out_of_material"]);
const ONLINE_WINDOW_MS = 15 * 60 * 1000;
const PRESENCE_TOUCH_INTERVAL_MS = 10 * 60 * 1000;
const ADMIN_SESSION_TOUCH_INTERVAL_MS = 60 * 1000; // Throttle admin session last_seen_at writes to once per minute
const UNUSED_PHANTOM_MAX_SPAN_MS = 15 * 1000; // Short-lived empty visits (< 15s) eligible for manual cleanup
const UNUSED_PHANTOM_GRACE_MS = 5 * 60 * 1000;
const UNUSED_STALE_INACTIVE_MS = 24 * 60 * 60 * 1000; // Empty profiles inactive >= 24h eligible for manual cleanup
const LEADERBOARD_CACHE_TTL_MS = 180 * 1000; // 180s in-memory leaderboard cache (updated in-place on writes)
const ONLINE_USERS_CACHE_TTL_MS = 20 * 1000; // 20s in-memory cache for online users list
const SYNC_META_CACHE_TTL_MS = 10 * 1000; // 10s in-memory cache for sync_meta (community_version + announcement)
const BOOTSTRAP_IDENTITY_CACHE_TTL_MS = 60 * 1000; // 60s in-memory cache for takenNames & customIdentities
const BLOCKED_USERS_CACHE_TTL_MS = 60 * 1000; // 60s in-memory cache for blocked_users lookup
const R2_QUOTA_CACHE_TTL_MS = 60 * 1000; // 60s in-memory cache for R2 quota status
const R2_CLASS_B_FLUSH_INTERVAL_MS = 60 * 1000; // Flush batched R2 Class B ops every 60s
const R2_CLASS_B_FLUSH_OPS = 50; // Or every 50 Class B ops
const NOTE_IMAGE_META_CACHE_MAX = 500; // Max cached note_images metadata rows
const VALID_USER_ROLES = new Set(["user", "supervisor"]);

// Bump on every Worker deploy (YYYY.MM.DD.N).
import catLedger from "../../cat-ledger.js";

const WORKER_VERSION = "2027.01.01.1";
const WORKER_SCHEMA_VERSION = 15;
const MAX_HELP_REQUEST_CHARS = 1000;
const HELP_EDIT_DEDUP_WINDOW_MS = 10 * 60 * 1000;
const MAX_HELP_NOTIFICATIONS_PER_USER = 40;
const VALID_HELP_STATUSES = new Set(["open", "resolved"]);
const VALID_HELP_SUBFILTERS = new Set(["all", "pending", "explained", "mine"]);
const DELTA_MAX_CHANGES = 200; // above this a full payload is cheaper and safer
const CHANGE_LOG_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const CHANGE_LOG_PRUNE_INTERVAL_MS = 6 * 60 * 60 * 1000;
const MAX_NOTE_IMAGES_PER_NOTE = 3;
const MAX_NOTE_IMAGE_BYTES = 350 * 1024;
const MAX_ANNOUNCEMENT_MEDIA_BYTES = 5 * 1024 * 1024;
const MAX_ANNOUNCEMENT_VIDEO_BYTES = 15 * 1024 * 1024;
const ANNOUNCEMENT_MEDIA_FILE_RE = /^(annm_[a-zA-Z0-9_-]{4,60}\.(webp|jpg|png|gif|mp4|webm))$/;
const ANNOUNCEMENT_MEDIA_KEY_RE = /^announcements\/(annm_[a-zA-Z0-9_-]{4,60}\.(webp|jpg|png|gif|mp4|webm))$/;
const ANNOUNCEMENT_MEDIA_PATH_RE = /^\/api\/announcement-media\/(annm_[a-zA-Z0-9_-]{4,60}\.(webp|jpg|png|gif|mp4|webm))$/;
const ANNOUNCEMENT_VIDEO_EXT_RE = /\.(mp4|webm)$/i;
const NOTE_IMAGE_UPLOAD_LIMIT_PER_HOUR = 30;
const NOTE_IMAGE_UNATTACHED_TTL_MS = 24 * 60 * 60 * 1000;
const GITHUB_REPO_OWNER = "TP4441";
const GITHUB_REPO_NAME = "MIKBATZ2_SHAIT";
const DEFAULT_CF_ACCOUNT_ID = "e612e80b92d2545210e838c4825c5ca0";
// Fallback for Cloudflare metrics queries only; the runtime D1 binding is defined in wrangler.toml. Verify before changing.
const DEFAULT_D1_DATABASE_ID = "cdb84971-6667-4879-bac6-9e6e27146b97";
const TELEMETRY_FLUSH_INTERVAL_MS = 180 * 1000; // 3 minutes (was 60s)
const TELEMETRY_FLUSH_REQUESTS = 100; // 100 requests (was 25)
const EXTERNAL_METRICS_CACHE_TTL_MS = 60 * 1000;

const CLOUDFLARE_FREE_QUOTAS = {
  workerRequestsPerDay: 100000,
  d1RowsReadPerDay: 5000000,
  d1RowsWrittenPerDay: 100000,
  d1StorageBytes: 500 * 1024 * 1024, // 500 MB per D1 database
  workerCpuMsPerRequest: 10,
  r2StorageBytes: 10 * 1024 * 1024 * 1024, // 10 GB/month free
  r2StorageHardCapBytes: Math.floor(9.5 * 1024 * 1024 * 1024), // 9.5 GB hard block (safety margin)
  r2ClassAPerMonth: 1000000, // 1M Class A ops/month free
  r2ClassAHardCap: 950000, // 950k hard block
  r2ClassBPerMonth: 10000000, // 10M Class B ops/month free
  r2ClassBHardCap: 9500000, // 9.5M hard block
};

const GITHUB_FREE_QUOTAS = {
  pagesSiteSizeKb: 1024 * 1024, // 1 GB
  pagesBandwidthGbPerMonth: 100,
  pagesBuildsPerHour: 10,
};

// In-memory per-isolate telemetry accumulator (flushed periodically to D1 to keep writes near-zero)
let telemetryState = {
  dayUtc: "",
  requestsTotal: 0,
  errors4xx: 0,
  errors5xx: 0,
  d1RowsRead: 0,
  d1RowsWritten: 0,
  endpoints: {},
  lastFlushAt: 0,
};

let githubMetricsCache = { fetchedAt: 0, data: null };
let githubVersionsCache = { fetchedAt: 0, data: null };
let cfAnalyticsCache = { fetchedAt: 0, data: null };

// In-memory per-isolate caches (safe across isolates: community cache is keyed by authoritative D1 community_version)
// Never share pending Promises across requests (Cloudflare handle_cross_request_promise_resolution).
let communityCache = { version: 0, data: null };
let communityInvalidationEpoch = 0;
let customQuestionsCache = { version: 0, items: null, responseJson: null };
let customQuestionsInvalidationEpoch = 0;
let lastChangeLogPruneAt = 0;

let leaderboardCache = { entries: null, fetchedAt: 0 };
let leaderboardInvalidationEpoch = 0;

let onlineUsersCache = { users: null, fetchedAt: 0 };
let onlineUsersInvalidationEpoch = 0;

let syncMetaCache = { data: null, fetchedAt: 0 };
let syncMetaInvalidationEpoch = 0;

let takenNamesCache = { map: null, fetchedAt: 0 };
let takenNamesInvalidationEpoch = 0;

let customIdentitiesCache = { list: null, fetchedAt: 0 };
let customIdentitiesInvalidationEpoch = 0;

let blockedUsersCache = { map: null, fetchedAt: 0 };
let blockedUsersInvalidationEpoch = 0;

let r2QuotaCache = { data: null, fetchedAt: 0 };
let r2QuotaInvalidationEpoch = 0;

const noteImageMetaCache = new Map();

let r2PendingClassBState = {
  monthUtc: "",
  count: 0,
  lastFlushAt: 0,
};

function invalidateCommunityCache() {
  communityInvalidationEpoch += 1;
  communityCache = { version: 0, data: null };
}

function invalidateCustomQuestionsCache() {
  customQuestionsInvalidationEpoch += 1;
  customQuestionsCache = { version: 0, items: null, responseJson: null };
}

function invalidateLeaderboardCache() {
  leaderboardInvalidationEpoch += 1;
  leaderboardCache = { entries: null, fetchedAt: 0 };
}

function invalidateOnlineUsersCache() {
  onlineUsersInvalidationEpoch += 1;
  onlineUsersCache = { users: null, fetchedAt: 0 };
}

function invalidateSyncMetaCache() {
  syncMetaInvalidationEpoch += 1;
  syncMetaCache = { data: null, fetchedAt: 0 };
}

function invalidateTakenNamesCache() {
  takenNamesInvalidationEpoch += 1;
  takenNamesCache = { map: null, fetchedAt: 0 };
}

function invalidateCustomIdentitiesCache() {
  customIdentitiesInvalidationEpoch += 1;
  customIdentitiesCache = { list: null, fetchedAt: 0 };
}

function invalidateBlockedUsersCache() {
  blockedUsersInvalidationEpoch += 1;
  blockedUsersCache = { map: null, fetchedAt: 0 };
}

function invalidateR2QuotaCache() {
  r2QuotaInvalidationEpoch += 1;
  r2QuotaCache = { data: null, fetchedAt: 0 };
}

function setCachedNoteImageMeta(imageId, meta) {
  if (!imageId || !meta) return;
  if (noteImageMetaCache.has(imageId)) {
    noteImageMetaCache.delete(imageId);
  } else if (noteImageMetaCache.size >= NOTE_IMAGE_META_CACHE_MAX) {
    const oldestKey = noteImageMetaCache.keys().next().value;
    if (oldestKey !== undefined) {
      noteImageMetaCache.delete(oldestKey);
    }
  }
  noteImageMetaCache.set(imageId, meta);
}

function deleteCachedNoteImageMeta(imageIds) {
  for (const id of imageIds || []) {
    if (id) noteImageMetaCache.delete(id);
  }
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-User-Id, X-Client-Secret, X-Question-Id, X-Image-Width, X-Image-Height, X-Community-Version, X-Progress-Version, X-Announcement-Id, X-Touch-Presence, X-Custom-Questions, X-Delta",
  "Access-Control-Max-Age": "86400",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
    },
  });
}

function errorResponse(message, status = 400, extra = {}) {
  return jsonResponse({ ok: false, error: message, ...extra }, status);
}

const textEncoder = new TextEncoder();

// Hebrew takes two bytes per character, so the string length is not the stored size.
function isProgressTooLarge(serialized) {
  if (serialized.length * 3 <= MAX_PROGRESS_JSON_BYTES) return false;
  return textEncoder.encode(serialized).byteLength > MAX_PROGRESS_JSON_BYTES;
}
const textDecoder = new TextDecoder();

function toBase64Url(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function sha256Bytes(value) {
  const buf = await crypto.subtle.digest("SHA-256", textEncoder.encode(String(value)));
  return new Uint8Array(buf);
}

async function sha256Hex(value) {
  const bytes = await sha256Bytes(value);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function getHmacKey(env) {
  const secretSource = env.TOKEN_SECRET || `mikbatz2-hmac-v1:${env.ADMIN_PASSWORD || ""}`;
  const rawKey = await sha256Bytes(secretSource);
  return crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function normalizeUserRole(raw) {
  return raw === "supervisor" ? "supervisor" : "user";
}

async function issueAdminToken(env, sessionId = null) {
  const now = Date.now();
  const expiresAt = now + TOKEN_TTL_MS;
  const headerB64 = toBase64Url(textEncoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payloadObj = { sub: "admin", iat: now, exp: expiresAt };
  if (sessionId) payloadObj.sid = sessionId;
  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payloadObj)));
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await getHmacKey(env);
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder.encode(signingInput));
  return {
    token: `${signingInput}.${toBase64Url(sig)}`,
    expiresAt,
  };
}

async function verifyAdminToken(request, env, options = {}) {
  const { touchPresence = true } = options || {};
  if (!env.ADMIN_PASSWORD || !String(env.ADMIN_PASSWORD).trim()) {
    return { valid: false, status: 503, error: "ADMIN_PASSWORD is not configured on server" };
  }
  const authHeader = request.headers.get("Authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { valid: false, status: 401, error: "Missing Authorization token" };
  }
  const parts = match[1].trim().split(".");
  if (parts.length !== 3) {
    return { valid: false, status: 401, error: "Malformed token" };
  }
  const [headerB64, payloadB64, sigB64] = parts;
  let sigBytes;
  try {
    sigBytes = fromBase64Url(sigB64);
  } catch {
    return { valid: false, status: 401, error: "Invalid token encoding" };
  }
  const key = await getHmacKey(env);
  const ok = await crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes,
    textEncoder.encode(`${headerB64}.${payloadB64}`)
  );
  if (!ok) {
    return { valid: false, status: 401, error: "Invalid token signature" };
  }
  try {
    const payload = JSON.parse(textDecoder.decode(fromBase64Url(payloadB64)));
    const now = Date.now();
    if (payload?.sub !== "admin" || typeof payload.exp !== "number" || payload.exp <= now) {
      return { valid: false, status: 401, error: "Token expired" };
    }
    const sid = typeof payload.sid === "string" && payload.sid.trim() ? payload.sid.trim() : null;
    if (sid) {
      const sess = await env.DB
        .prepare(
          `SELECT s.session_id, s.user_id, s.user_name, s.user_emoji, s.last_seen_at, s.expires_at, s.revoked_at,
                  i.name AS identity_name, i.emoji AS identity_emoji
           FROM admin_sessions s
           LEFT JOIN identities i ON i.user_id = s.user_id AND s.user_id != ''
           WHERE s.session_id = ?`
        )
        .bind(sid)
        .first();
      if (!sess || Number(sess.revoked_at) > 0 || Number(sess.expires_at) <= now) {
        return { valid: false, status: 401, error: "Admin session expired or revoked" };
      }
      if (touchPresence && now - Number(sess.last_seen_at || 0) >= ADMIN_SESSION_TOUCH_INTERVAL_MS) {
        await env.DB
          .prepare("UPDATE admin_sessions SET last_seen_at = ? WHERE session_id = ?")
          .bind(now, sid)
          .run();
      }
      return {
        valid: true,
        expiresAt: payload.exp,
        sessionId: sid,
        userId: sess.user_id || "",
        userName: sess.identity_name || sess.user_name || "",
        userEmoji: sess.identity_emoji || sess.user_emoji || "",
      };
    }
    return { valid: true, expiresAt: payload.exp, sessionId: null, userId: "", userName: "", userEmoji: "" };
  } catch {
    return { valid: false, status: 401, error: "Invalid token payload" };
  }
}

async function verifyAdminOrSupervisor(request, env) {
  const authHeader = request.headers.get("Authorization") || "";
  if (authHeader.trim()) {
    const adminAuth = await verifyAdminToken(request, env);
    if (!adminAuth.valid) {
      return { ok: false, status: adminAuth.status, error: adminAuth.error };
    }
    return { ok: true, actorType: "admin", adminAuth };
  }

  const userId = String(request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(request.headers.get("X-Client-Secret") || "");
  if (userId || clientSecret) {
    const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret, { touchPresence: true });
    if (!auth.ok) {
      return {
        ok: false,
        status: auth.status === 404 ? 401 : auth.status,
        error: auth.error,
        blocked: auth.blocked,
        blockedReason: auth.blockedReason,
      };
    }
    if (normalizeUserRole(auth.identity?.role) !== "supervisor") {
      return { ok: false, status: 403, error: "Forbidden: supervisor role required" };
    }
    return { ok: true, actorType: "supervisor", userId, identity: auth.identity };
  }

  return { ok: false, status: 401, error: "Missing Authorization token" };
}

async function readJsonBody(request) {
  try {
    const text = await request.text();
    if (!text || !text.trim()) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "local-dev"
  );
}

function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function formatOverrideRow(row) {
  if (!row) return null;
  const obj = {
    hidden: Boolean(row.hidden),
    updatedAt: Number(row.updated_at) || 0,
  };
  if (row.stem !== null && row.stem !== undefined) obj.stem = row.stem;
  if (row.options_json !== null && row.options_json !== undefined) {
    const parsed = parseJsonSafe(row.options_json, null);
    if (Array.isArray(parsed)) obj.options = parsed;
  }
  if (row.correct_json !== null && row.correct_json !== undefined) {
    const parsed = parseJsonSafe(row.correct_json, null);
    if (Array.isArray(parsed)) obj.correct = parsed;
  }
  if (row.all_accepted !== null && row.all_accepted !== undefined) {
    obj.allAccepted = Boolean(row.all_accepted);
  }
  if (row.appeal_note !== null && row.appeal_note !== undefined) {
    obj.appealNote = row.appeal_note;
  }
  if (row.subject !== null && row.subject !== undefined) {
    obj.subject = row.subject;
  }
  if (row.topic !== null && row.topic !== undefined) {
    obj.topic = row.topic;
  }
  if (row.updated_by_user_id) {
    obj.updatedByUserId = String(row.updated_by_user_id);
  }
  if (row.updated_by_name) {
    obj.updatedByName = String(row.updated_by_name);
  }
  if (row.updated_by_emoji) {
    obj.updatedByEmoji = String(row.updated_by_emoji);
  }
  if (row.updated_by_role) {
    obj.updatedByRole = String(row.updated_by_role);
  }
  return obj;
}

async function getCustomIdentitiesList(db) {
  try {
    const { results } = await db
      .prepare("SELECT name, emoji, category, created_at FROM custom_identities ORDER BY created_at ASC")
      .all();
    return (results || []).map((row) => ({
      name: row.name,
      emoji: row.emoji,
      category: row.category,
      createdAt: Number(row.created_at) || 0,
      custom: true,
    }));
  } catch {
    return [];
  }
}

async function getTakenNamesMap(db) {
  const { results } = await db.prepare("SELECT user_id, name FROM identities").all();
  const takenNames = {};
  for (const row of results || []) {
    if (row.name && row.user_id) {
      takenNames[row.name] = row.user_id;
    }
  }
  return takenNames;
}

async function getOnlineUsersList(db, now = Date.now()) {
  const cutoff = now - ONLINE_WINDOW_MS;
  const { results } = await db
    .prepare(
      `SELECT user_id, name, emoji, category, last_seen_at
       FROM identities
       WHERE last_seen_at >= ?
         AND name != ''
         AND COALESCE(blocked, 0) = 0
         AND user_id NOT IN (SELECT user_id FROM blocked_users)
       ORDER BY last_seen_at DESC`
    )
    .bind(cutoff)
    .all();
  return (results || []).map((row) => ({
    userId: row.user_id,
    name: row.name,
    emoji: row.emoji,
    category: row.category || "",
    lastSeenAt: Number(row.last_seen_at) || 0,
  }));
}

async function getCachedCustomIdentitiesList(db, now = Date.now()) {
  if (
    customIdentitiesCache.list &&
    now - customIdentitiesCache.fetchedAt < BOOTSTRAP_IDENTITY_CACHE_TTL_MS
  ) {
    return customIdentitiesCache.list;
  }
  const epochBefore = customIdentitiesInvalidationEpoch;
  const list = await getCustomIdentitiesList(db);
  if (epochBefore === customIdentitiesInvalidationEpoch) {
    customIdentitiesCache = { list, fetchedAt: Date.now() };
  }
  return list;
}

async function getCachedTakenNamesMap(db, now = Date.now()) {
  if (
    takenNamesCache.map &&
    now - takenNamesCache.fetchedAt < BOOTSTRAP_IDENTITY_CACHE_TTL_MS
  ) {
    return takenNamesCache.map;
  }

  const epochBefore = takenNamesInvalidationEpoch;
  const map = await getTakenNamesMap(db);
  if (epochBefore === takenNamesInvalidationEpoch) {
    takenNamesCache = { map, fetchedAt: Date.now() };
  }
  return map;
}

async function getCachedOnlineUsersList(db, now = Date.now()) {
  const cutoff = now - ONLINE_WINDOW_MS;
  if (
    onlineUsersCache.users &&
    now - onlineUsersCache.fetchedAt < ONLINE_USERS_CACHE_TTL_MS
  ) {
    return onlineUsersCache.users.filter((u) => u.lastSeenAt >= cutoff);
  }

  const epochBefore = onlineUsersInvalidationEpoch;
  const users = await getOnlineUsersList(db, now);
  if (epochBefore === onlineUsersInvalidationEpoch) {
    onlineUsersCache = { users, fetchedAt: Date.now() };
  }
  return users;
}

function normalizeSyncCode(raw) {
  if (typeof raw !== "string") return null;
  let str = raw.trim();
  const hashMatch = str.match(/#sync=([^&\s]+)/i);
  if (hashMatch) str = hashMatch[1];
  const clean = str.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return SYNC_CODE_REGEX.test(clean) ? clean : null;
}

function summarizeProgress(prog) {
  const safe = prog && typeof prog === "object" ? prog : {};
  const solvedCount = safe.attempts && typeof safe.attempts === "object" ? Object.keys(safe.attempts).length : 0;
  const notesCount = safe.notes && typeof safe.notes === "object"
    ? Object.values(safe.notes).filter((t) => typeof t === "string" && t.trim()).length
    : 0;
  const flagsCount = safe.flags && typeof safe.flags === "object"
    ? Object.values(safe.flags).filter((f) => f && (f.star || f.unsure || f.problem)).length
    : 0;
  return { solvedCount, notesCount, flagsCount };
}

const VALID_STUDY_MODES = new Set(["practice", "flashcard", "drill", "help"]);
const MAX_SESSION_ARRAY_LEN = 2000;
const MAX_SIM_HISTORY_LEN = 100;

function sanitizeStudySession(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const mode = VALID_STUDY_MODES.has(raw.mode) ? raw.mode : "practice";
  const rawFilters = raw.filters && typeof raw.filters === "object" && !Array.isArray(raw.filters) ? raw.filters : {};
  const rawDrillFilters = raw.drillFilters && typeof raw.drillFilters === "object" && !Array.isArray(raw.drillFilters) ? raw.drillFilters : {};
  const rawHelpFilters = raw.helpFilters && typeof raw.helpFilters === "object" && !Array.isArray(raw.helpFilters) ? raw.helpFilters : {};
  const toStrArray = (val) =>
    Array.isArray(val)
      ? val.filter((x) => typeof x === "string" && x.length > 0 && x.length <= 120).slice(0, MAX_SESSION_ARRAY_LEN)
      : [];
  const normalizeSource = (val) => (val === "exams" || val === "practice" ? val : "all");
  const normalizeHelpStatus = (val) => (VALID_HELP_SUBFILTERS.has(val) ? val : "all");

  const lastQIdByMode = {};
  if (raw.lastQIdByMode && typeof raw.lastQIdByMode === "object" && !Array.isArray(raw.lastQIdByMode)) {
    for (const m of VALID_STUDY_MODES) {
      const qid = raw.lastQIdByMode[m];
      if (typeof qid === "string" && qid.length > 0 && qid.length <= 120) {
        lastQIdByMode[m] = qid;
      }
    }
  }

  const lastIndexByMode = {};
  if (raw.lastIndexByMode && typeof raw.lastIndexByMode === "object" && !Array.isArray(raw.lastIndexByMode)) {
    for (const m of VALID_STUDY_MODES) {
      const n = Number(raw.lastIndexByMode[m]);
      if (Number.isFinite(n) && n >= 0) {
        lastIndexByMode[m] = Math.floor(n);
      }
    }
  }

  return {
    mode,
    filters: {
      source: normalizeSource(rawFilters.source),
      exams: toStrArray(rawFilters.exams),
      subjects: toStrArray(rawFilters.subjects),
      topics: toStrArray(rawFilters.topics),
      difficulties: toStrArray(rawFilters.difficulties),
      statuses: toStrArray(rawFilters.statuses),
      search: typeof rawFilters.search === "string" ? rawFilters.search.slice(0, 500) : "",
      recalledOnly: rawFilters.recalledOnly === true,
      mergePathology: rawFilters.mergePathology !== undefined ? Boolean(rawFilters.mergePathology) : true,
    },
    filterCollapsed: Boolean(raw.filterCollapsed),
    shuffleOptions: Boolean(raw.shuffleOptions),
    shuffledOrder: Array.isArray(raw.shuffledOrder) ? toStrArray(raw.shuffledOrder) : null,
    drillFilters: {
      source: normalizeSource(rawDrillFilters.source),
      exams: toStrArray(rawDrillFilters.exams),
      subjects: toStrArray(rawDrillFilters.subjects),
      topics: toStrArray(rawDrillFilters.topics),
      difficulties: toStrArray(rawDrillFilters.difficulties),
      search: typeof rawDrillFilters.search === "string" ? rawDrillFilters.search.slice(0, 500) : "",
      recalledOnly: rawDrillFilters.recalledOnly === true,
    },
    drillShuffledOrder: Array.isArray(raw.drillShuffledOrder) ? toStrArray(raw.drillShuffledOrder) : null,
    helpFilters: {
      source: normalizeSource(rawHelpFilters.source),
      exams: toStrArray(rawHelpFilters.exams),
      subjects: toStrArray(rawHelpFilters.subjects),
      topics: toStrArray(rawHelpFilters.topics),
      difficulties: toStrArray(rawHelpFilters.difficulties),
      statuses: toStrArray(rawHelpFilters.statuses),
      search: typeof rawHelpFilters.search === "string" ? rawHelpFilters.search.slice(0, 500) : "",
      recalledOnly: rawHelpFilters.recalledOnly === true,
      mergePathology: rawHelpFilters.mergePathology !== undefined ? Boolean(rawHelpFilters.mergePathology) : true,
      helpStatus: normalizeHelpStatus(rawHelpFilters.helpStatus),
    },
    helpShuffledOrder: Array.isArray(raw.helpShuffledOrder) ? toStrArray(raw.helpShuffledOrder) : null,
    topicsFoldPreference: typeof raw.topicsFoldPreference === "boolean" ? raw.topicsFoldPreference : null,
    lastQIdByMode,
    lastIndexByMode,
    deviceId: typeof raw.deviceId === "string" ? raw.deviceId.slice(0, 80) : "",
  };
}

function sanitizeActiveSim(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const questionIds = Array.isArray(raw.questionIds)
    ? raw.questionIds.filter((x) => typeof x === "string" && x.length > 0 && x.length <= 120).slice(0, MAX_SESSION_ARRAY_LEN)
    : [];
  if (questionIds.length === 0) return null;

  const answers = {};
  if (raw.answers && typeof raw.answers === "object" && !Array.isArray(raw.answers)) {
    for (const [qId, val] of Object.entries(raw.answers).slice(0, MAX_SESSION_ARRAY_LEN)) {
      const idx = Number(val);
      if (typeof qId === "string" && qId.length > 0 && qId.length <= 120 && Number.isInteger(idx) && idx >= 0 && idx < 10) {
        answers[qId] = idx;
      }
    }
  }

  const flagged = Array.isArray(raw.flagged)
    ? Array.from(
        new Set(raw.flagged.filter((x) => typeof x === "string" && x.length > 0 && x.length <= 120))
      ).slice(0, MAX_SESSION_ARRAY_LEN)
    : [];

  const struck = {};
  if (raw.struck && typeof raw.struck === "object" && !Array.isArray(raw.struck)) {
    for (const [qId, arr] of Object.entries(raw.struck).slice(0, MAX_SESSION_ARRAY_LEN)) {
      if (typeof qId !== "string" || qId.length === 0 || qId.length > 120 || !Array.isArray(arr)) continue;
      const cleanArr = Array.from(
        new Set(arr.map((x) => Number(x)).filter((x) => Number.isInteger(x) && x >= 0 && x < 10))
      );
      if (cleanArr.length > 0) struck[qId] = cleanArr;
    }
  }

  const rawIdx = Number(raw.currentIndex);
  const currentIndex = Number.isFinite(rawIdx)
    ? Math.max(0, Math.min(questionIds.length - 1, Math.floor(rawIdx)))
    : 0;
  const hasTimer = Boolean(raw.hasTimer);
  const rawSec = Number(raw.secondsLeft);
  const secondsLeft = hasTimer && Number.isFinite(rawSec) ? Math.max(0, Math.floor(rawSec)) : 0;
  const rawInitSec = Number(raw.initialSeconds);
  const initialSeconds = hasTimer && Number.isFinite(rawInitSec) ? Math.max(0, Math.floor(rawInitSec)) : 0;
  const rawElapsedSec = Number(raw.elapsedSeconds);
  const elapsedSeconds = Number.isFinite(rawElapsedSec) ? Math.max(0, Math.floor(rawElapsedSec)) : 0;

  return {
    label: typeof raw.label === "string" ? raw.label.slice(0, 160) : "",
    simType: raw.simType === "custom" ? "custom" : "full",
    examName: typeof raw.examName === "string" ? raw.examName.slice(0, 80) : "",
    questionIds,
    answers,
    flagged,
    struck,
    currentIndex,
    secondsLeft,
    initialSeconds,
    elapsedSeconds,
    hasTimer,
    timerHidden: Boolean(raw.timerHidden),
    shuffleOpts: Boolean(raw.shuffleOpts),
    practiceMode: Boolean(raw.practiceMode),
    deviceId: typeof raw.deviceId === "string" ? raw.deviceId.slice(0, 80) : "",
  };
}

function sanitizeSimHistoryEntry(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const id = typeof raw.id === "string" ? raw.id.trim().slice(0, 80) : "";
  if (!id) return null;

  const questionIds = Array.isArray(raw.questionIds)
    ? raw.questionIds.filter((x) => typeof x === "string" && x.length > 0 && x.length <= 120).slice(0, MAX_SESSION_ARRAY_LEN)
    : [];
  if (questionIds.length === 0) return null;
  const qIdSet = new Set(questionIds);

  const answers = {};
  if (raw.answers && typeof raw.answers === "object" && !Array.isArray(raw.answers)) {
    for (const [qId, val] of Object.entries(raw.answers)) {
      const idx = Number(val);
      if (qIdSet.has(qId) && Number.isInteger(idx) && idx >= 0 && idx < 10) {
        answers[qId] = idx;
      }
    }
  }

  const cleanIdArray = (arr) =>
    Array.isArray(arr)
      ? Array.from(new Set(arr.filter((x) => typeof x === "string" && qIdSet.has(x)))).slice(0, MAX_SESSION_ARRAY_LEN)
      : [];

  const completedAt = Number(raw.completedAt);
  if (!Number.isFinite(completedAt) || completedAt <= 0) return null;

  const totalCount = questionIds.length;
  const rawCorrect = Number(raw.correctCount);
  const correctCount = Number.isFinite(rawCorrect)
    ? Math.max(0, Math.min(totalCount, Math.floor(rawCorrect)))
    : 0;
  const answeredCount = Object.keys(answers).length;
  const rawWrong = Number(raw.wrongCount);
  const wrongCount = Number.isFinite(rawWrong)
    ? Math.max(0, Math.min(totalCount, Math.floor(rawWrong)))
    : Math.max(0, answeredCount - correctCount);
  const rawSkipped = Number(raw.skippedCount);
  const skippedCount = Number.isFinite(rawSkipped)
    ? Math.max(0, Math.min(totalCount, Math.floor(rawSkipped)))
    : Math.max(0, totalCount - answeredCount);

  const hasTimer = Boolean(raw.hasTimer);
  const initialSeconds = hasTimer && Number.isFinite(Number(raw.initialSeconds))
    ? Math.max(0, Math.floor(Number(raw.initialSeconds)))
    : 0;
  const elapsedSeconds = Number.isFinite(Number(raw.elapsedSeconds))
    ? Math.max(0, Math.floor(Number(raw.elapsedSeconds)))
    : 0;

  return {
    id,
    label: typeof raw.label === "string" ? raw.label.slice(0, 160) : "",
    simType: raw.simType === "custom" ? "custom" : "full",
    examName: typeof raw.examName === "string" ? raw.examName.slice(0, 80) : "",
    completedAt: Math.floor(completedAt),
    hasTimer,
    initialSeconds,
    elapsedSeconds,
    shuffleOpts: Boolean(raw.shuffleOpts),
    practiceMode: Boolean(raw.practiceMode),
    questionIds,
    answers,
    flagged: cleanIdArray(raw.flagged),
    unsure: cleanIdArray(raw.unsure),
    correctCount,
    wrongCount,
    skippedCount,
    totalCount,
    scorePct: Math.round((correctCount / totalCount) * 100),
  };
}

function mergeProgressPayloads(base, incoming) {
  const b = base && typeof base === "object" ? base : {};
  const i = incoming && typeof incoming === "object" ? incoming : {};
  const resetAt = Math.max(Number(b.resetAt) || 0, Number(i.resetAt) || 0);

  const merged = {
    identity: i.identity || b.identity || null,
    attempts: {},
    clearedAttempts: {},
    flags: {},
    flagUpdatedAt: {},
    notes: {},
    noteUpdatedAt: {},
    struck: {},
    struckUpdatedAt: {},
    highlights: {},
    highlightUpdatedAt: {},
    drillStreak: {},
    drillStreakUpdatedAt: {},
    dailyStats: {},
    dailyStatsByDevice: {},
    dailyStatsUpdatedAt: 0,
    studySession: null,
    studySessionUpdatedAt: 0,
    activeSim: null,
    activeSimUpdatedAt: 0,
    simHistory: [],
    simHistoryDeleted: {},
    flashcardSrs: {},
    customFlashcards: {},
    customFlashcardsDeleted: {},
    resetAt,
  };

  // 1. Attempts + clearedAttempts tombstones
  const attemptIds = new Set([
    ...Object.keys(b.attempts || {}),
    ...Object.keys(i.attempts || {}),
    ...Object.keys(b.clearedAttempts || {}),
    ...Object.keys(i.clearedAttempts || {}),
  ]);
  for (const qId of attemptIds) {
    const bAtt = b.attempts?.[qId];
    const iAtt = i.attempts?.[qId];
    const bAttTs = bAtt && typeof bAtt === "object" && bAtt.selected !== undefined ? Number(bAtt.ts) || 1 : 0;
    const iAttTs = iAtt && typeof iAtt === "object" && iAtt.selected !== undefined ? Number(iAtt.ts) || 1 : 0;
    const bestAtt = iAttTs >= bAttTs ? (iAttTs > 0 ? { ...iAtt, ts: iAttTs } : null) : { ...bAtt, ts: bAttTs };
    const bestAttTs = bestAtt ? bestAtt.ts : 0;

    const bClr = Number(b.clearedAttempts?.[qId]) || 0;
    const iClr = Number(i.clearedAttempts?.[qId]) || 0;
    const maxItemClr = Math.max(bClr, iClr);
    const effectiveClr = Math.max(resetAt, maxItemClr);

    if (bestAtt && bestAttTs > effectiveClr) {
      merged.attempts[qId] = bestAtt;
    } else if (maxItemClr > resetAt) {
      merged.clearedAttempts[qId] = maxItemClr;
    }
  }

  // 2. Flags (star, unsure, problem) per-flag timestamp
  const flagKeys = ["star", "unsure", "problem"];
  const flagQIds = new Set([
    ...Object.keys(b.flags || {}),
    ...Object.keys(i.flags || {}),
    ...Object.keys(b.flagUpdatedAt || {}),
    ...Object.keys(i.flagUpdatedAt || {}),
  ]);
  for (const qId of flagQIds) {
    const outFlags = {};
    const outTs = {};
    for (const fk of flagKeys) {
      const bVal = Boolean(b.flags?.[qId]?.[fk]);
      const bRawTs = Number(b.flagUpdatedAt?.[qId]?.[fk]) || 0;
      const bTs = bRawTs > 0 ? bRawTs : bVal ? 1 : 0;

      const iVal = Boolean(i.flags?.[qId]?.[fk]);
      const iRawTs = Number(i.flagUpdatedAt?.[qId]?.[fk]) || 0;
      const iTs = iRawTs > 0 ? iRawTs : iVal ? 1 : 0;

      const winTs = Math.max(bTs, iTs);
      if (winTs <= resetAt) continue;
      const winVal = iTs >= bTs ? iVal : bVal;
      if (winVal) outFlags[fk] = true;
      outTs[fk] = winTs;
    }
    if (Object.keys(outFlags).length > 0) merged.flags[qId] = outFlags;
    if (Object.keys(outTs).length > 0) merged.flagUpdatedAt[qId] = outTs;
  }

  // 3. Struck options per question
  const struckQIds = new Set([
    ...Object.keys(b.struck || {}),
    ...Object.keys(i.struck || {}),
    ...Object.keys(b.struckUpdatedAt || {}),
    ...Object.keys(i.struckUpdatedAt || {}),
  ]);
  for (const qId of struckQIds) {
    const bArr = Array.isArray(b.struck?.[qId]) ? b.struck[qId] : null;
    const bRawTs = Number(b.struckUpdatedAt?.[qId]) || 0;
    const bTs = bRawTs > 0 ? bRawTs : bArr && bArr.length > 0 ? 1 : 0;

    const iArr = Array.isArray(i.struck?.[qId]) ? i.struck[qId] : null;
    const iRawTs = Number(i.struckUpdatedAt?.[qId]) || 0;
    const iTs = iRawTs > 0 ? iRawTs : iArr && iArr.length > 0 ? 1 : 0;

    const winTs = Math.max(bTs, iTs);
    if (winTs <= resetAt) continue;
    const winArr = iTs >= bTs ? iArr : bArr;
    if (winArr && winArr.length > 0) {
      merged.struck[qId] = Array.from(new Set(winArr));
    }
    merged.struckUpdatedAt[qId] = winTs;
  }

  // 3b. Question stem highlights per question ([start, end][])
  const highlightQIds = new Set([
    ...Object.keys(b.highlights || {}),
    ...Object.keys(i.highlights || {}),
    ...Object.keys(b.highlightUpdatedAt || {}),
    ...Object.keys(i.highlightUpdatedAt || {}),
  ]);
  for (const qId of highlightQIds) {
    const bArr = Array.isArray(b.highlights?.[qId]) ? b.highlights[qId] : null;
    const bRawTs = Number(b.highlightUpdatedAt?.[qId]) || 0;
    const bTs = bRawTs > 0 ? bRawTs : bArr && bArr.length > 0 ? 1 : 0;

    const iArr = Array.isArray(i.highlights?.[qId]) ? i.highlights[qId] : null;
    const iRawTs = Number(i.highlightUpdatedAt?.[qId]) || 0;
    const iTs = iRawTs > 0 ? iRawTs : iArr && iArr.length > 0 ? 1 : 0;

    const winTs = Math.max(bTs, iTs);
    if (winTs <= resetAt) continue;
    const winArr = iTs >= bTs ? iArr : bArr;
    if (Array.isArray(winArr)) {
      const valid = [];
      for (const r of winArr) {
        if (!Array.isArray(r) || r.length < 2) continue;
        const s = Math.max(0, Math.floor(Number(r[0])));
        const e = Math.max(0, Math.floor(Number(r[1])));
        if (Number.isFinite(s) && Number.isFinite(e) && e > s) valid.push([s, e]);
      }
      if (valid.length > 0) {
        valid.sort((a, b2) => a[0] - b2[0] || a[1] - b2[1]);
        const norm = [valid[0]];
        for (let idx = 1; idx < valid.length; idx++) {
          const last = norm[norm.length - 1];
          if (valid[idx][0] <= last[1]) last[1] = Math.max(last[1], valid[idx][1]);
          else norm.push(valid[idx]);
        }
        merged.highlights[qId] = norm;
      }
    }
    merged.highlightUpdatedAt[qId] = winTs;
  }

  // 4. Drill streak per question
  const streakQIds = new Set([
    ...Object.keys(b.drillStreak || {}),
    ...Object.keys(i.drillStreak || {}),
    ...Object.keys(b.drillStreakUpdatedAt || {}),
    ...Object.keys(i.drillStreakUpdatedAt || {}),
  ]);
  for (const qId of streakQIds) {
    const bVal = Number(b.drillStreak?.[qId]) || 0;
    const bRawTs = Number(b.drillStreakUpdatedAt?.[qId]) || 0;
    const bTs = bRawTs > 0 ? bRawTs : bVal > 0 ? 1 : 0;

    const iVal = Number(i.drillStreak?.[qId]) || 0;
    const iRawTs = Number(i.drillStreakUpdatedAt?.[qId]) || 0;
    const iTs = iRawTs > 0 ? iRawTs : iVal > 0 ? 1 : 0;

    const winTs = Math.max(bTs, iTs);
    if (winTs <= resetAt) continue;
    const winVal = iTs >= bTs ? iVal : bVal;
    if (winVal > 0) merged.drillStreak[qId] = winVal;
    merged.drillStreakUpdatedAt[qId] = winTs;
  }

  // 5. Personal notes per question
  const noteQIds = new Set([
    ...Object.keys(b.notes || {}),
    ...Object.keys(i.notes || {}),
    ...Object.keys(b.noteUpdatedAt || {}),
    ...Object.keys(i.noteUpdatedAt || {}),
  ]);
  for (const qId of noteQIds) {
    const bVal = typeof b.notes?.[qId] === "string" ? b.notes[qId] : "";
    const bRawTs = Number(b.noteUpdatedAt?.[qId]) || 0;
    const bTs = bRawTs > 0 ? bRawTs : bVal.trim() ? 1 : 0;

    const iVal = typeof i.notes?.[qId] === "string" ? i.notes[qId] : "";
    const iRawTs = Number(i.noteUpdatedAt?.[qId]) || 0;
    const iTs = iRawTs > 0 ? iRawTs : iVal.trim() ? 1 : 0;

    const winTs = Math.max(bTs, iTs);
    if (winTs <= resetAt) continue;
    const winVal = iTs >= bTs ? iVal : bVal;
    if (winVal.trim()) merged.notes[qId] = winVal;
    merged.noteUpdatedAt[qId] = winTs;
  }

  // 6. Daily stats per device -> summed into dailyStats
  const getSideDailyByDevice = (side) => {
    const rawByDev = side.dailyStatsByDevice && typeof side.dailyStatsByDevice === "object"
      ? side.dailyStatsByDevice
      : {};
    const hasByDev = Object.keys(rawByDev).length > 0;
    const rawDaily = side.dailyStats && typeof side.dailyStats === "object" ? side.dailyStats : {};
    const hasDaily = Object.keys(rawDaily).length > 0;
    const sideTs = Number(side.dailyStatsUpdatedAt) || (hasByDev || hasDaily ? 1 : 0);
    if (sideTs <= resetAt) return { byDev: {}, ts: 0 };
    if (hasByDev) return { byDev: rawByDev, ts: sideTs };
    if (hasDaily) return { byDev: { _legacy: rawDaily }, ts: sideTs };
    return { byDev: {}, ts: sideTs };
  };

  const bDaily = getSideDailyByDevice(b);
  const iDaily = getSideDailyByDevice(i);
  merged.dailyStatsUpdatedAt = Math.max(bDaily.ts, iDaily.ts);

  for (const devMap of [bDaily.byDev, iDaily.byDev]) {
    for (const [devId, byDate] of Object.entries(devMap)) {
      if (!byDate || typeof byDate !== "object") continue;
      if (!merged.dailyStatsByDevice[devId]) merged.dailyStatsByDevice[devId] = {};
      for (const [dateKey, entry] of Object.entries(byDate)) {
        if (!entry || typeof entry !== "object") continue;
        const ans = Math.max(0, Number(entry.answered) || 0);
        const cor = Math.max(0, Math.min(ans, Number(entry.correct) || 0));
        const cur = merged.dailyStatsByDevice[devId][dateKey] || { answered: 0, correct: 0 };
        merged.dailyStatsByDevice[devId][dateKey] = {
          answered: Math.max(cur.answered, ans),
          correct: Math.max(cur.correct, cor),
        };
      }
    }
  }

  for (const byDate of Object.values(merged.dailyStatsByDevice)) {
    for (const [dateKey, entry] of Object.entries(byDate)) {
      if (!merged.dailyStats[dateKey]) {
        merged.dailyStats[dateKey] = { answered: 0, correct: 0 };
      }
      merged.dailyStats[dateKey].answered += entry.answered;
      merged.dailyStats[dateKey].correct += entry.correct;
    }
  }

  // 7. Study session state (LWW by studySessionUpdatedAt)
  const bSess = sanitizeStudySession(b.studySession);
  const bSessRawTs = Number(b.studySessionUpdatedAt) || 0;
  const bSessTs = bSessRawTs > 0 ? bSessRawTs : bSess ? 1 : 0;

  const iSess = sanitizeStudySession(i.studySession);
  const iSessRawTs = Number(i.studySessionUpdatedAt) || 0;
  const iSessTs = iSessRawTs > 0 ? iSessRawTs : iSess ? 1 : 0;

  const winSessTs = Math.max(bSessTs, iSessTs);
  if (winSessTs > resetAt) {
    merged.studySession =
      iSessTs > bSessTs ? iSess : bSessTs > iSessTs ? bSess : iSess ?? bSess;
    merged.studySessionUpdatedAt = winSessTs;
  }

  // 8. Active exam simulation (LWW with tombstone support via activeSim: null)
  const bSim = sanitizeActiveSim(b.activeSim);
  const bSimRawTs = Number(b.activeSimUpdatedAt) || 0;
  const bSimTs = bSimRawTs > 0 ? bSimRawTs : bSim ? 1 : 0;

  const iSim = sanitizeActiveSim(i.activeSim);
  const iSimRawTs = Number(i.activeSimUpdatedAt) || 0;
  const iSimTs = iSimRawTs > 0 ? iSimRawTs : iSim ? 1 : 0;

  const winSimTs = Math.max(bSimTs, iSimTs);
  if (winSimTs > resetAt) {
    let winSim;
    if (iSimTs > bSimTs) winSim = iSim;
    else if (bSimTs > iSimTs) winSim = bSim;
    else winSim = iSim === null || bSim === null ? null : iSim ?? bSim;
    merged.activeSim = winSim;
    merged.activeSimUpdatedAt = winSimTs;
  }

  // 9. Completed exam simulation history + deletion tombstones
  const simDelIds = new Set([
    ...Object.keys(b.simHistoryDeleted || {}),
    ...Object.keys(i.simHistoryDeleted || {}),
  ]);
  for (const simId of simDelIds) {
    if (typeof simId !== "string" || !simId || simId.length > 80) continue;
    const delTs = Math.max(
      Number(b.simHistoryDeleted?.[simId]) || 0,
      Number(i.simHistoryDeleted?.[simId]) || 0
    );
    if (delTs > resetAt) {
      merged.simHistoryDeleted[simId] = delTs;
    }
  }

  const simById = new Map();
  for (const list of [b.simHistory, i.simHistory]) {
    if (!Array.isArray(list)) continue;
    for (const rawItem of list) {
      const clean = sanitizeSimHistoryEntry(rawItem);
      if (!clean) continue;
      if (clean.completedAt <= resetAt) continue;
      const delTs = merged.simHistoryDeleted[clean.id] || 0;
      if (delTs > 0 && clean.completedAt <= delTs) continue;
      const existing = simById.get(clean.id);
      if (!existing || clean.completedAt >= existing.completedAt) {
        simById.set(clean.id, clean);
      }
    }
  }
  merged.simHistory = Array.from(simById.values())
    .sort((a, b2) => b2.completedAt - a.completedAt)
    .slice(0, MAX_SIM_HISTORY_LEN);

  // 10. Flashcard SRS entries (LWW by updatedAt, respecting resetAt)
  const MAX_FC_SRS = 5000;
  const VALID_FC_STATES = new Set(["new", "learning", "review", "relearning"]);
  const srsIds = new Set([
    ...Object.keys(b.flashcardSrs || {}),
    ...Object.keys(i.flashcardSrs || {}),
  ]);
  const srsEntries = [];
  for (const cardId of srsIds) {
    if (typeof cardId !== "string" || !cardId || cardId.length > 100) continue;
    const bE = b.flashcardSrs?.[cardId];
    const iE = i.flashcardSrs?.[cardId];
    const bTs = bE && typeof bE === "object" ? Math.max(0, Math.floor(Number(bE.updatedAt) || 0)) : 0;
    const iTs = iE && typeof iE === "object" ? Math.max(0, Math.floor(Number(iE.updatedAt) || 0)) : 0;
    const winTs = Math.max(bTs, iTs);
    if (winTs <= resetAt) continue;
    const win = iTs >= bTs ? iE : bE;
    if (!win || typeof win !== "object" || Array.isArray(win)) continue;
    srsEntries.push([
      cardId,
      {
        state: VALID_FC_STATES.has(win.state) ? win.state : "new",
        reps: Math.max(0, Math.min(1000, Math.floor(Number(win.reps) || 0))),
        intervalDays: Math.max(0, Math.min(3650, Math.round((Number(win.intervalDays) || 0) * 100) / 100)),
        ease: Math.max(1.3, Math.min(3.5, Math.round((Number(win.ease) || 2.5) * 100) / 100)),
        dueAt: Math.max(0, Math.floor(Number(win.dueAt) || 0)),
        lapses: Math.max(0, Math.min(1000, Math.floor(Number(win.lapses) || 0))),
        lastGrade: Math.max(0, Math.min(4, Math.floor(Number(win.lastGrade) || 0))),
        updatedAt: winTs,
      },
    ]);
  }
  srsEntries.sort((a, c) => c[1].updatedAt - a[1].updatedAt);
  for (const [cardId, val] of srsEntries.slice(0, MAX_FC_SRS)) {
    merged.flashcardSrs[cardId] = val;
  }

  // 11. Custom flashcards + deletion tombstones (LWW by updatedAt, respecting resetAt)
  const MAX_CUSTOM_FC = 500;
  const cleanCustomFc = (raw, fallbackId) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 100) : fallbackId;
    const front = typeof raw.front === "string" ? raw.front.replace(/\r\n/g, "\n").trim().slice(0, 2000) : "";
    const back = typeof raw.back === "string" ? raw.back.replace(/\r\n/g, "\n").trim().slice(0, 2000) : "";
    if (!id || !front || !back) return null;
    const createdAt = Math.max(0, Math.floor(Number(raw.createdAt) || 0));
    const updatedAt = Math.max(createdAt, Math.floor(Number(raw.updatedAt) || createdAt));
    if (updatedAt <= 0) return null;
    return {
      id,
      front,
      back,
      pearl: typeof raw.pearl === "string" ? raw.pearl.trim().slice(0, 500) : "",
      subject: typeof raw.subject === "string" ? raw.subject.trim().slice(0, 80) : "",
      topic: typeof raw.topic === "string" ? raw.topic.trim().slice(0, 160) : "",
      sourceQuestionId: typeof raw.sourceQuestionId === "string" ? raw.sourceQuestionId.trim().slice(0, 100) : "",
      createdBy: raw.createdBy === "dr-cat" ? "dr-cat" : "manual",
      createdAt,
      updatedAt,
    };
  };
  const customFcIds = new Set([
    ...Object.keys(b.customFlashcards || {}),
    ...Object.keys(i.customFlashcards || {}),
    ...Object.keys(b.customFlashcardsDeleted || {}),
    ...Object.keys(i.customFlashcardsDeleted || {}),
  ]);
  const keptCustomFc = [];
  for (const cid of customFcIds) {
    if (typeof cid !== "string" || !cid || cid.length > 100) continue;
    const delTs = Math.max(
      Number(b.customFlashcardsDeleted?.[cid]) || 0,
      Number(i.customFlashcardsDeleted?.[cid]) || 0
    );
    const bC = cleanCustomFc(b.customFlashcards?.[cid], cid);
    const iC = cleanCustomFc(i.customFlashcards?.[cid], cid);
    const bTs = bC?.updatedAt || 0;
    const iTs = iC?.updatedAt || 0;
    const best = iTs >= bTs ? iC : bC;
    const bestTs = best ? best.updatedAt : 0;
    if (best && bestTs > Math.max(resetAt, delTs)) {
      keptCustomFc.push([cid, best]);
    } else if (delTs > resetAt) {
      merged.customFlashcardsDeleted[cid] = Math.floor(delTs);
    }
  }
  keptCustomFc.sort((a, c) => c[1].updatedAt - a[1].updatedAt);
  for (const [cid, card] of keptCustomFc.slice(0, MAX_CUSTOM_FC)) {
    merged.customFlashcards[cid] = card;
  }

  return merged;
}

async function verifyAgainstExistingIdentity(db, existing, userId, secretHash, touchPresence = true) {
  const now = Date.now();
  const identityStale = now - Number(existing.last_seen_at || 0) >= PRESENCE_TOUCH_INTERVAL_MS;

  if (existing.client_secret_hash && existing.client_secret_hash === secretHash) {
    if (touchPresence && identityStale) {
      await db.prepare("UPDATE identities SET last_seen_at = ? WHERE user_id = ? AND COALESCE(last_seen_at, 0) <= ?").bind(now, userId, now - PRESENCE_TOUCH_INTERVAL_MS).run();
    }
    return { ok: true, secretHash, identity: existing };
  }

  const deviceRow = await db
    .prepare("SELECT secret_hash, last_seen_at FROM user_device_secrets WHERE secret_hash = ? AND user_id = ?")
    .bind(secretHash, userId)
    .first();

  if (deviceRow) {
    if (touchPresence) {
      const updates = [];
      if (now - Number(deviceRow.last_seen_at || 0) >= PRESENCE_TOUCH_INTERVAL_MS) {
        updates.push(
          db.prepare("UPDATE user_device_secrets SET last_seen_at = ? WHERE secret_hash = ? AND COALESCE(last_seen_at, 0) <= ?").bind(now, secretHash, now - PRESENCE_TOUCH_INTERVAL_MS).run()
        );
      }
      if (identityStale) {
        updates.push(db.prepare("UPDATE identities SET last_seen_at = ? WHERE user_id = ? AND COALESCE(last_seen_at, 0) <= ?").bind(now, userId, now - PRESENCE_TOUCH_INTERVAL_MS).run());
      }
      if (updates.length > 0) {
        await Promise.all(updates);
      }
    }
    return { ok: true, secretHash, identity: existing };
  }

  if (!existing.client_secret_hash) {
    return { ok: false, status: 403, error: "Forbidden: unclaimed identity cannot be accessed" };
  }

  return { ok: false, status: 403, error: "Forbidden: clientSecret mismatch" };
}

async function getCachedBlockedUsersMap(db, now = Date.now()) {
  if (
    blockedUsersCache.map &&
    now - blockedUsersCache.fetchedAt < BLOCKED_USERS_CACHE_TTL_MS
  ) {
    return blockedUsersCache.map;
  }
  const epochBefore = blockedUsersInvalidationEpoch;
  const map = new Map();
  try {
    const { results } = await db
      .prepare("SELECT user_id, reason, blocked_at FROM blocked_users")
      .all();
    for (const row of results || []) {
      if (row.user_id) {
        map.set(row.user_id, {
          blocked: true,
          blockedAt: Number(row.blocked_at) || 0,
          reason: String(row.reason || "").trim(),
        });
      }
    }
  } catch {
    // Table might not exist yet before migration
  }
  if (epochBefore === blockedUsersInvalidationEpoch) {
    blockedUsersCache = { map, fetchedAt: Date.now() };
  }
  return map;
}

async function getBlockedStatus(db, userId, existingIdentity = null) {
  if (existingIdentity && Number(existingIdentity.blocked) === 1) {
    return {
      blocked: true,
      blockedAt: Number(existingIdentity.blocked_at) || 0,
      reason: String(existingIdentity.blocked_reason || "").trim(),
    };
  }
  if (!userId) return { blocked: false, blockedAt: 0, reason: "" };
  const blockedMap = await getCachedBlockedUsersMap(db);
  const entry = blockedMap.get(userId);
  if (entry) {
    return entry;
  }
  return { blocked: false, blockedAt: 0, reason: "" };
}

function buildBlockedErrorResult(blockInfo) {
  const reason = String(blockInfo?.reason || "").trim();
  return {
    ok: false,
    status: 403,
    blocked: true,
    blockedReason: reason,
    error: reason ? `המשתמש נחסם על ידי המנהל: ${reason}` : "המשתמש נחסם על ידי המנהל",
  };
}

function authFailureResponse(auth) {
  const extra = auth.blocked ? { blocked: true, blockedReason: auth.blockedReason || "" } : {};
  return errorResponse(auth.error, auth.status, extra);
}

async function verifyExistingClientSecret(db, userId, clientSecret, options = {}) {
  const { touchPresence = true } = options || {};
  if (!userId || typeof userId !== "string" || userId.length > 80) {
    return { ok: false, status: 400, error: "Invalid userId" };
  }
  if (!clientSecret || typeof clientSecret !== "string" || clientSecret.length < 8 || clientSecret.length > 256) {
    return { ok: false, status: 403, error: "Missing or invalid clientSecret" };
  }

  const secretHash = await sha256Hex(clientSecret);
  const existing = await db
    .prepare(
      `SELECT user_id, name, emoji, category, client_secret_hash, sync_code_hash, last_seen_at,
              blocked, blocked_at, blocked_reason, admin_renamed_at, COALESCE(role, 'user') AS role
       FROM identities WHERE user_id = ?`
    )
    .bind(userId)
    .first();

  const blockInfo = await getBlockedStatus(db, userId, existing);
  if (blockInfo.blocked) {
    return buildBlockedErrorResult(blockInfo);
  }

  if (!existing) {
    return { ok: false, status: 404, error: "Identity not found" };
  }

  return verifyAgainstExistingIdentity(db, existing, userId, secretHash, touchPresence);
}

async function verifyOrBindClientSecret(db, userId, clientSecret, identityInfo = null, options = {}) {
  const { touchPresence = true } = options || {};
  if (!userId || typeof userId !== "string" || userId.length > 80) {
    return { ok: false, status: 400, error: "Invalid userId" };
  }
  if (!clientSecret || typeof clientSecret !== "string" || clientSecret.length < 8 || clientSecret.length > 256) {
    return { ok: false, status: 403, error: "Missing or invalid clientSecret" };
  }

  const secretHash = await sha256Hex(clientSecret);
  const existing = await db
    .prepare(
      `SELECT user_id, name, emoji, category, client_secret_hash, sync_code_hash, last_seen_at,
              blocked, blocked_at, blocked_reason, admin_renamed_at, COALESCE(role, 'user') AS role
       FROM identities WHERE user_id = ?`
    )
    .bind(userId)
    .first();

  const blockInfo = await getBlockedStatus(db, userId, existing);
  if (blockInfo.blocked) {
    return buildBlockedErrorResult(blockInfo);
  }

  if (existing) {
    return verifyAgainstExistingIdentity(db, existing, userId, secretHash, touchPresence);
  }

  // First time seeing this userId — create identity row if info is provided
  const now = Date.now();
  const name = String(identityInfo?.name || "").trim();
  const emoji = String(identityInfo?.emoji || "👤").trim();
  const category = String(identityInfo?.category || "").trim();
  if (name) {
    const conflictRow = await db
      .prepare("SELECT user_id FROM identities WHERE name = ? AND user_id != ?")
      .bind(name, userId)
      .first();
    if (conflictRow) {
      return { ok: false, status: 409, conflict: true, error: "Nickname already taken" };
    }
    await db
      .prepare(
        `INSERT INTO identities (user_id, name, emoji, category, client_secret_hash, first_seen_at, last_seen_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(userId, name, emoji, category, secretHash, now, now)
      .run();
    invalidateOnlineUsersCache();
    invalidateTakenNamesCache();
    const created = await db
      .prepare(
        `SELECT user_id, name, emoji, category, client_secret_hash, sync_code_hash, last_seen_at,
                blocked, blocked_at, blocked_reason, admin_renamed_at, COALESCE(role, 'user') AS role
         FROM identities WHERE user_id = ?`
      )
      .bind(userId)
      .first();
    return { ok: true, secretHash, identity: created };
  }
  return { ok: true, secretHash, identity: null };
}

function validateAnnouncementImageUrl(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s || s.length > 1000 || /[\u0000-\u001f\u007f\s]/.test(s)) return "";
  if (ANNOUNCEMENT_MEDIA_PATH_RE.test(s)) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

function validateAnnouncementImageKey(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  return ANNOUNCEMENT_MEDIA_KEY_RE.test(s) ? s : "";
}

function getAnnouncementMediaUrlForKey(env, r2Key) {
  const match = validateAnnouncementImageKey(r2Key).match(ANNOUNCEMENT_MEDIA_KEY_RE);
  if (!match) return "";
  const filename = match[1];
  const publicBase = getNoteImagesBaseUrl(env);
  return publicBase ? `${publicBase}/announcements/${filename}` : `/api/announcement-media/${filename}`;
}

function isAnnouncementVideoUrl(url) {
  if (typeof url !== "string" || !url) return false;
  if (ANNOUNCEMENT_MEDIA_PATH_RE.test(url)) return ANNOUNCEMENT_VIDEO_EXT_RE.test(url);
  try {
    const parsed = new URL(url);
    return ANNOUNCEMENT_VIDEO_EXT_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

function parseSiteAnnouncement(rawJson, now = Date.now(), { includeExpired = false } = {}) {
  if (!rawJson) return null;
  let parsed = rawJson;
  if (typeof rawJson === "string") {
    const trimmed = rawJson.trim();
    if (!trimmed) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object") return null;
  const id = String(parsed.id || "").trim();
  const message = String(parsed.message || "").trim();
  const imageUrl = validateAnnouncementImageUrl(parsed.imageUrl);
  const imageKey = validateAnnouncementImageKey(parsed.imageKey);
  const imageAlt = String(parsed.imageAlt || "").trim().slice(0, 200);
  const isVideo = Boolean(
    imageUrl && (
      parsed.mediaType === "video" ||
      ANNOUNCEMENT_VIDEO_EXT_RE.test(imageKey) ||
      isAnnouncementVideoUrl(imageUrl)
    )
  );
  if (!id || (!message && !imageUrl)) return null;
  const title = String(parsed.title || "").trim();
  const createdAt = Number(parsed.createdAt) || 0;
  const expiresAt = Math.max(0, Number(parsed.expiresAt) || 0);
  const isExpired = expiresAt > 0 && now >= expiresAt;
  if (isExpired && !includeExpired) return null;
  const out = {
    id,
    title,
    message,
    createdAt,
    expiresAt,
    createdByName: String(parsed.createdByName || "").trim(),
    createdByEmoji: String(parsed.createdByEmoji || "").trim(),
  };
  if (imageUrl) {
    out.imageUrl = imageUrl;
    if (isVideo) out.mediaType = "video";
    if (imageAlt) out.imageAlt = imageAlt;
  }
  if (includeExpired) {
    if (imageKey) out.imageKey = imageKey;
    out.isExpired = isExpired;
  }
  return out;
}

async function getSyncMetaState(db, now = Date.now()) {
  // customQuestionsVersion 0 means migration 0017 has not run: keep sending
  // the questions inline, exactly as before.
  const read = (columns) => db.prepare(`SELECT ${columns} FROM sync_meta WHERE id = 1`).first();
  let row;
  try {
    row = await read("community_version, announcement_json, custom_questions_version");
  } catch {
    try {
      row = await read("community_version, announcement_json");
    } catch {
      row = await read("community_version");
    }
  }
  return {
    communityVersion: Number(row?.community_version) || 1,
    customQuestionsVersion: Number(row?.custom_questions_version) || 0,
    announcement: parseSiteAnnouncement(row?.announcement_json, now),
    rawAnnouncement: parseSiteAnnouncement(row?.announcement_json, now, { includeExpired: true }),
  };
}

async function getCachedSyncMetaState(db, now = Date.now()) {
  if (
    syncMetaCache.data &&
    now - syncMetaCache.fetchedAt < SYNC_META_CACHE_TTL_MS
  ) {
    const rawAnnouncement = syncMetaCache.data.rawAnnouncement || null;
    const activeAnnouncement =
      rawAnnouncement && (!rawAnnouncement.expiresAt || rawAnnouncement.expiresAt > now)
        ? rawAnnouncement
        : null;
    return {
      communityVersion: syncMetaCache.data.communityVersion,
      customQuestionsVersion: syncMetaCache.data.customQuestionsVersion,
      announcement: activeAnnouncement,
      rawAnnouncement,
    };
  }
  const epochBefore = syncMetaInvalidationEpoch;
  const data = await getSyncMetaState(db, now);
  if (epochBefore === syncMetaInvalidationEpoch) {
    syncMetaCache = {
      data: {
        communityVersion: data.communityVersion,
        customQuestionsVersion: data.customQuestionsVersion,
        rawAnnouncement: data.rawAnnouncement,
      },
      fetchedAt: Date.now(),
    };
  }
  return data;
}

async function getCommunityVersion(db) {
  const meta = await getSyncMetaState(db);
  return meta.communityVersion;
}

// `changes` lists what was touched: [{ kind: "note"|"problem"|"override"|"custom", qId, owner }].
// Omit it for wide edits (rename, block, import); clients then get everything.
const CUSTOM_DELTA_BATCH_LIMIT = 50;

async function writeVersionBump(db, now, changes, custom) {
  let list;
  if (custom) {
    list =
      Array.isArray(changes) && changes.length > 0 && changes.length <= CUSTOM_DELTA_BATCH_LIMIT
        ? changes
        : [{ kind: "custom_full" }];
  } else {
    list =
      Array.isArray(changes) && changes.length > 0 && changes.length <= DELTA_MAX_CHANGES
        ? changes
        : [{ kind: "full" }];
  }
  const upsert = db
    .prepare(
      custom
        ? `INSERT INTO sync_meta (id, community_version, custom_questions_version, updated_at)
           VALUES (1, 2, 2, ?)
           ON CONFLICT(id) DO UPDATE SET
             community_version = community_version + 1,
             custom_questions_version = custom_questions_version + 1,
             updated_at = excluded.updated_at`
        : `INSERT INTO sync_meta (id, community_version, updated_at)
           VALUES (1, 2, ?)
           ON CONFLICT(id) DO UPDATE SET
             community_version = community_version + 1,
             updated_at = excluded.updated_at`
    )
    .bind(now);
  // One statement for all rows: the free plan limits queries per request.
  const statements = [
    upsert,
    db
      .prepare(
        `INSERT INTO community_changes (version, custom_version, kind, q_id, owner_user_id, created_at)
         SELECT s.community_version, ${custom ? "s.custom_questions_version" : "0"},
                json_extract(j.value, '$.kind'),
                COALESCE(json_extract(j.value, '$.qId'), ''),
                COALESCE(json_extract(j.value, '$.owner'), ''),
                ?
         FROM sync_meta s, json_each(?) j
         WHERE s.id = 1`
      )
      .bind(now, JSON.stringify(list)),
  ];
  if (now - lastChangeLogPruneAt > CHANGE_LOG_PRUNE_INTERVAL_MS) {
    lastChangeLogPruneAt = now;
    statements.push(db.prepare("DELETE FROM community_changes WHERE created_at < ?").bind(now - CHANGE_LOG_TTL_MS));
  }
  try {
    await db.batch(statements);
  } catch {
    // Migration 0018 (or 0017) not applied yet: still move the versions. The
    // gap this leaves in the log makes clients fetch everything.
    try {
      await upsert.run();
    } catch {
      await db
        .prepare(
          `INSERT INTO sync_meta (id, community_version, updated_at)
           VALUES (1, 2, ?)
           ON CONFLICT(id) DO UPDATE SET
             community_version = community_version + 1,
             updated_at = excluded.updated_at`
        )
        .bind(now)
        .run();
    }
  }
}

async function bumpCommunityVersion(db, changes = null, now = Date.now()) {
  await writeVersionBump(db, now, changes, false);
  invalidateCommunityCache();
  invalidateSyncMetaCache();
}

// For approved community questions. Also moves community_version, so clients
// that predate custom_questions_version still refresh.
async function bumpCustomQuestionsVersion(db, qIds, now = Date.now()) {
  await writeVersionBump(
    db,
    now,
    qIds.map((qId) => ({ kind: "custom", qId })),
    true
  );
  invalidateCustomQuestionsCache();
  invalidateSyncMetaCache();
  const meta = await getSyncMetaState(db, now).catch(() => null);
  return meta?.customQuestionsVersion || null;
}

const noteChange = (qId, owner) => [{ kind: "note", qId, owner }];
const problemChange = (qId, owner) => [{ kind: "problem", qId, owner }];
const overrideChange = (qId) => [{ kind: "override", qId }];
const helpChange = (qId, requestId) => [{ kind: "help", qId, owner: requestId }];

async function syncDeletionToUserProgress(db, userId, qId, kind, now = Date.now()) {
  if (!userId || !qId) return;
  const row = await db
    .prepare("SELECT progress_json, version FROM user_progress WHERE user_id = ?")
    .bind(userId)
    .first();
  if (!row) return;
  const prog = parseJsonSafe(row.progress_json, null);
  if (!prog || typeof prog !== "object") return;

  let changed = false;
  if (kind === "note") {
    const hadNote = Boolean(prog.notes && Object.prototype.hasOwnProperty.call(prog.notes, qId));
    const prevTs = Number(prog.noteUpdatedAt?.[qId]) || 0;
    if (hadNote || prevTs < now) {
      if (prog.notes && typeof prog.notes === "object") {
        delete prog.notes[qId];
      }
      if (!prog.noteUpdatedAt || typeof prog.noteUpdatedAt !== "object") {
        prog.noteUpdatedAt = {};
      }
      prog.noteUpdatedAt[qId] = now;
      changed = true;
    }
  } else if (kind === "problem") {
    const hadFlag = Boolean(prog.flags?.[qId]?.problem);
    const prevTs = Number(prog.flagUpdatedAt?.[qId]?.problem) || 0;
    if (hadFlag || prevTs < now) {
      if (prog.flags?.[qId] && typeof prog.flags[qId] === "object") {
        delete prog.flags[qId].problem;
        if (Object.keys(prog.flags[qId]).length === 0) {
          delete prog.flags[qId];
        }
      }
      if (!prog.flagUpdatedAt || typeof prog.flagUpdatedAt !== "object") {
        prog.flagUpdatedAt = {};
      }
      if (!prog.flagUpdatedAt[qId] || typeof prog.flagUpdatedAt[qId] !== "object") {
        prog.flagUpdatedAt[qId] = {};
      }
      prog.flagUpdatedAt[qId].problem = now;
      changed = true;
    }
  }

  if (!changed) return;
  const serialized = JSON.stringify(prog);
  if (isProgressTooLarge(serialized)) return;
  const nextVersion = (Number(row.version) || 1) + 1;
  await db
    .prepare("UPDATE user_progress SET progress_json = ?, updated_at = ?, version = ? WHERE user_id = ?")
    .bind(serialized, now, nextVersion, userId)
    .run();
  invalidateLeaderboardCache();
}

function parseNoteImagesJson(raw) {
  if (!raw || raw === "[]") return [];
  const parsed = typeof raw === "string" ? parseJsonSafe(raw, []) : raw;
  if (!Array.isArray(parsed)) return [];
  const out = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id || "").trim();
    if (!id || !/^[a-zA-Z0-9_-]{4,80}$/.test(id)) continue;
    const entry = {
      id,
      w: Math.max(0, Number(item.w) || 0),
      h: Math.max(0, Number(item.h) || 0),
      bytes: Math.max(0, Number(item.bytes) || 0),
    };
    if (item.ext && item.ext !== "webp" && /^[a-z0-9]{2,5}$/.test(String(item.ext))) {
      entry.ext = String(item.ext);
    }
    out.push(entry);
    if (out.length >= MAX_NOTE_IMAGES_PER_NOTE) break;
  }
  return out;
}

function getNoteImagesBaseUrl(env) {
  return String(env?.R2_PUBLIC_BASE_URL || "").trim().replace(/\/+$/, "");
}

function getUtcMonthKey(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 7);
}

function buildR2QuotaStatus(base, additionalBytes = 0) {
  const storageBytes = Number(base?.storageBytes) || 0;
  const imagesCount = Number(base?.imagesCount) || 0;
  const classAOps = Number(base?.classAOps) || 0;
  const pendingClassB = base?.monthUtc && r2PendingClassBState.monthUtc === base.monthUtc
    ? r2PendingClassBState.count
    : 0;
  const classBOps = (Number(base?.classBOps) || 0) + pendingClassB;

  let blockedReason = "";
  let quotaType = "";
  if (storageBytes + additionalBytes > CLOUDFLARE_FREE_QUOTAS.r2StorageHardCapBytes) {
    blockedReason = "האתר הגיע למכסת האחסון החינמית של R2 (9.5 GB / 10 GB) — העלאת תמונות חדשות נחסמה כדי למנוע חיוב.";
    quotaType = "storage";
  } else if (classAOps >= CLOUDFLARE_FREE_QUOTAS.r2ClassAHardCap) {
    blockedReason = "האתר הגיע למכסת פעולות הכתיבה החודשית החינמית של R2 (Class A) — העלאת תמונות נחסמה עד החודש הבא.";
    quotaType = "classA";
  } else if (classBOps >= CLOUDFLARE_FREE_QUOTAS.r2ClassBHardCap) {
    blockedReason = "האתר הגיע למכסת פעולות הקריאה החודשית החינמית של R2 (Class B) — פעולות R2 נחסמו עד החודש הבא.";
    quotaType = "classB";
  }

  return {
    monthUtc: base.monthUtc,
    imagesCount,
    storageBytes,
    storageLimit: CLOUDFLARE_FREE_QUOTAS.r2StorageBytes,
    storageHardCap: CLOUDFLARE_FREE_QUOTAS.r2StorageHardCapBytes,
    classAOps,
    classALimit: CLOUDFLARE_FREE_QUOTAS.r2ClassAPerMonth,
    classAHardCap: CLOUDFLARE_FREE_QUOTAS.r2ClassAHardCap,
    classBOps,
    classBLimit: CLOUDFLARE_FREE_QUOTAS.r2ClassBPerMonth,
    classBHardCap: CLOUDFLARE_FREE_QUOTAS.r2ClassBHardCap,
    blocked: Boolean(blockedReason),
    quotaType,
    blockedReason,
  };
}

async function fetchR2QuotaBase(db, now = Date.now()) {
  const monthUtc = getUtcMonthKey(now);
  const [storageRow, usageRow] = await Promise.all([
    db.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS totalBytes, COUNT(*) AS cnt FROM note_images").first().catch(() => null),
    db.prepare("SELECT class_a_ops, class_b_ops FROM r2_monthly_usage WHERE month_utc = ?").bind(monthUtc).first().catch(() => null),
  ]);
  return {
    monthUtc,
    storageBytes: Number(storageRow?.totalBytes) || 0,
    imagesCount: Number(storageRow?.cnt) || 0,
    classAOps: Number(usageRow?.class_a_ops) || 0,
    classBOps: Number(usageRow?.class_b_ops) || 0,
  };
}

async function getR2QuotaStatus(db, now = Date.now(), additionalBytes = 0) {
  const base = await fetchR2QuotaBase(db, now);
  return buildR2QuotaStatus(base, additionalBytes);
}

async function getCachedR2QuotaStatus(db, now = Date.now(), additionalBytes = 0) {
  const monthUtc = getUtcMonthKey(now);
  if (
    r2QuotaCache.data &&
    r2QuotaCache.data.monthUtc === monthUtc &&
    now - r2QuotaCache.fetchedAt < R2_QUOTA_CACHE_TTL_MS
  ) {
    return buildR2QuotaStatus(r2QuotaCache.data, additionalBytes);
  }
  const epochBefore = r2QuotaInvalidationEpoch;
  const base = await fetchR2QuotaBase(db, now);
  if (epochBefore === r2QuotaInvalidationEpoch) {
    r2QuotaCache = { data: base, fetchedAt: Date.now() };
  }
  return buildR2QuotaStatus(base, additionalBytes);
}

async function flushR2PendingClassB(db, force = false, now = Date.now()) {
  if (!db || r2PendingClassBState.count <= 0) return;
  if (
    !force &&
    r2PendingClassBState.count < R2_CLASS_B_FLUSH_OPS &&
    now - r2PendingClassBState.lastFlushAt < R2_CLASS_B_FLUSH_INTERVAL_MS
  ) {
    return;
  }

  const monthUtc = r2PendingClassBState.monthUtc || getUtcMonthKey(now);
  const deltaB = r2PendingClassBState.count;
  r2PendingClassBState.count = 0;
  r2PendingClassBState.lastFlushAt = now;

  await db
    .prepare(
      `INSERT INTO r2_monthly_usage (month_utc, class_a_ops, class_b_ops, updated_at)
       VALUES (?, 0, ?, ?)
       ON CONFLICT(month_utc) DO UPDATE SET
         class_b_ops = r2_monthly_usage.class_b_ops + excluded.class_b_ops,
         updated_at = excluded.updated_at`
    )
    .bind(monthUtc, deltaB, now)
    .run()
    .catch(() => {
      r2PendingClassBState.count += deltaB;
    });
}

async function queueR2ClassBOp(db, ctx, now = Date.now()) {
  const monthUtc = getUtcMonthKey(now);
  if (r2PendingClassBState.monthUtc && r2PendingClassBState.monthUtc !== monthUtc && r2PendingClassBState.count > 0) {
    await flushR2PendingClassB(db, true, now);
  }
  if (!r2PendingClassBState.monthUtc) {
    r2PendingClassBState.monthUtc = monthUtc;
    r2PendingClassBState.lastFlushAt = now;
  } else if (r2PendingClassBState.monthUtc !== monthUtc) {
    r2PendingClassBState.monthUtc = monthUtc;
    r2PendingClassBState.lastFlushAt = now;
  }
  r2PendingClassBState.count += 1;
  const shouldFlush =
    r2PendingClassBState.count >= R2_CLASS_B_FLUSH_OPS ||
    now - r2PendingClassBState.lastFlushAt >= R2_CLASS_B_FLUSH_INTERVAL_MS;
  if (shouldFlush) {
    const p = flushR2PendingClassB(db, false, now);
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(p);
    } else {
      await p;
    }
  }
}

async function incrementR2MonthlyOps(db, { classA = 0, classB = 0 } = {}, now = Date.now()) {
  const monthUtc = getUtcMonthKey(now);
  let extraB = 0;
  if (r2PendingClassBState.monthUtc === monthUtc && r2PendingClassBState.count > 0) {
    extraB = r2PendingClassBState.count;
    r2PendingClassBState.count = 0;
    r2PendingClassBState.lastFlushAt = now;
  }
  const totalB = classB + extraB;
  if (!classA && !totalB) return;
  await db
    .prepare(
      `INSERT INTO r2_monthly_usage (month_utc, class_a_ops, class_b_ops, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(month_utc) DO UPDATE SET
         class_a_ops = r2_monthly_usage.class_a_ops + excluded.class_a_ops,
         class_b_ops = r2_monthly_usage.class_b_ops + excluded.class_b_ops,
         updated_at = excluded.updated_at`
    )
    .bind(monthUtc, classA, totalB, now)
    .run()
    .catch(() => {});
  invalidateR2QuotaCache();
}

function detectImageMagic(bytes, { allowGif = false } = {}) {
  if (!(bytes instanceof Uint8Array)) return null;
  if (allowGif && bytes.byteLength >= 6) {
    // GIF: "GIF87a" or "GIF89a"
    if (
      bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 &&
      (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61
    ) {
      return { mime: "image/gif", ext: "gif" };
    }
  }
  if (bytes.byteLength < 12) return null;
  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  return null;
}

const MP4_ALLOWED_BRANDS = new Set([
  "isom", "iso2", "iso3", "iso4", "iso5", "iso6",
  "avc1", "mp41", "mp42", "M4V ", "mp4v", "dash", "MSNV", "f4v ",
]);

function detectAnnouncementMediaMagic(bytes) {
  if (!(bytes instanceof Uint8Array)) return null;
  const img = detectImageMagic(bytes, { allowGif: true });
  if (img) return { ...img, kind: "image" };

  // MP4: ISO BMFF "ftyp" box at offset 4 with a browser-compatible MP4 major brand
  if (
    bytes.byteLength >= 12 &&
    bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (MP4_ALLOWED_BRANDS.has(brand)) {
      return { mime: "video/mp4", ext: "mp4", kind: "video" };
    }
  }

  // WebM: EBML header (1A 45 DF A3) with DocType "webm" in the opening header bytes
  if (
    bytes.byteLength >= 16 &&
    bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3
  ) {
    const headEnd = Math.min(bytes.byteLength, 64);
    for (let i = 4; i <= headEnd - 4; i++) {
      if (bytes[i] === 0x77 && bytes[i + 1] === 0x65 && bytes[i + 2] === 0x62 && bytes[i + 3] === 0x6d) {
        return { mime: "video/webm", ext: "webm", kind: "video" };
      }
    }
  }

  return null;
}

async function purgeAnnouncementMediaCache(requestUrl, r2Key) {
  if (!requestUrl || !r2Key) return;
  const match = validateAnnouncementImageKey(r2Key).match(ANNOUNCEMENT_MEDIA_KEY_RE);
  if (!match) return;
  try {
    const cache = typeof caches !== "undefined" ? caches.default : null;
    if (!cache) return;
    await cache.delete(
      new Request(new URL(`/api/announcement-media/${encodeURIComponent(match[1])}`, requestUrl).toString(), { method: "GET" })
    ).catch(() => {});
  } catch {
    // Ignore cache errors
  }
}

async function deleteR2KeysSafe(env, keys) {
  if (!env?.NOTE_IMAGES || !Array.isArray(keys) || keys.length === 0) return;
  const clean = [...new Set(keys.filter((k) => typeof k === "string" && k.length > 0))];
  if (clean.length === 0) return;
  try {
    await env.NOTE_IMAGES.delete(clean);
  } catch {
    // Ignore R2 deletion errors for already-missing objects
  }
}

async function purgeNoteImageCache(requestUrl, imageIds) {
  if (!requestUrl || !Array.isArray(imageIds) || imageIds.length === 0) return;
  try {
    const cache = typeof caches !== "undefined" ? caches.default : null;
    if (!cache) return;
    await Promise.all(
      imageIds.map((id) =>
        cache.delete(new Request(new URL(`/api/note-images/${encodeURIComponent(id)}`, requestUrl).toString(), { method: "GET" })).catch(() => {})
      )
    );
  } catch {
    // Ignore cache errors
  }
}

async function deleteNoteImagesByIds(env, imageIds, requestUrl = "") {
  const cleanIds = [...new Set((imageIds || []).map((id) => String(id || "").trim()).filter(Boolean))];
  if (cleanIds.length === 0) return;
  const placeholders = cleanIds.map(() => "?").join(",");
  const rowsRes = await env.DB
    .prepare(`SELECT image_id, r2_key FROM note_images WHERE image_id IN (${placeholders})`)
    .bind(...cleanIds)
    .all()
    .catch(() => ({ results: [] }));
  const r2Keys = (rowsRes.results || []).map((r) => r.r2_key);
  await deleteR2KeysSafe(env, r2Keys);
  await env.DB.prepare(`DELETE FROM note_images WHERE image_id IN (${placeholders})`).bind(...cleanIds).run().catch(() => {});
  deleteCachedNoteImageMeta(cleanIds);
  invalidateR2QuotaCache();
  if (requestUrl) {
    await purgeNoteImageCache(requestUrl, cleanIds);
  }
}

async function cleanupOrphanNoteImages(env, now = Date.now()) {
  try {
    const cutoff = now - NOTE_IMAGE_UNATTACHED_TTL_MS;
    const stale = await env.DB
      .prepare("SELECT image_id, r2_key FROM note_images WHERE attached = 0 AND created_at < ? LIMIT 10")
      .bind(cutoff)
      .all();
    const rows = stale?.results || [];
    if (rows.length === 0) return;
    await deleteR2KeysSafe(env, rows.map((r) => r.r2_key));
    const staleIds = rows.map((r) => r.image_id);
    const placeholders = rows.map(() => "?").join(",");
    await env.DB
      .prepare(`DELETE FROM note_images WHERE image_id IN (${placeholders})`)
      .bind(...staleIds)
      .run();
    deleteCachedNoteImageMeta(staleIds);
    invalidateR2QuotaCache();
  } catch {
    // Best-effort background cleanup
  }
}

const NOTE_COLUMNS = "q_id, user_id, author, emoji, category, text, images_json, updated_at";
const REPLY_COLUMNS =
  "reply_id, q_id, note_user_id, parent_reply_id, reply_to_author, user_id, author, emoji, category, text, created_at, updated_at";
const PROBLEM_COLUMNS = "q_id, user_id, type, text, author, emoji, category, updated_at";
const FLAG_COLUMNS = "q_id, problem_user_id, flagger_user_id, author, emoji, category, created_at";
const OVERRIDE_COLUMNS =
  "q_id, hidden, stem, options_json, correct_json, all_accepted, appeal_note, subject, topic, updated_at, updated_by_user_id, updated_by_name, updated_by_emoji, updated_by_role";
const CUSTOM_PUBLIC_COLUMNS = `q_id, kind, exam_name, subject, topic, difficulty, stem, options_json, correct_json, all_accepted, appeal_note, explanation, images_json,
  submitted_by_user_id, submitted_by_name, submitted_by_emoji, submitted_by_category, created_at, updated_at`;
const APPROVED_CUSTOM_SQL = `SELECT ${CUSTOM_PUBLIC_COLUMNS} FROM custom_questions WHERE status = 'approved' ORDER BY created_at ASC`;

const noteFromRow = (r) => ({
  author: r.author,
  emoji: r.emoji,
  category: r.category,
  text: r.text,
  images: parseNoteImagesJson(r.images_json),
  updatedAt: Number(r.updated_at) || 0,
});
const replyFromRow = (r) => ({
  replyId: r.reply_id,
  parentReplyId: r.parent_reply_id || null,
  replyToAuthor: r.reply_to_author || "",
  userId: r.user_id,
  author: r.author,
  emoji: r.emoji,
  category: r.category,
  text: r.text,
  createdAt: Number(r.created_at) || 0,
  updatedAt: Number(r.updated_at) || 0,
});
const problemFromRow = (r) => ({
  type: r.type,
  text: r.text,
  author: r.author,
  emoji: r.emoji,
  category: r.category,
  updatedAt: Number(r.updated_at) || 0,
});
const flagFromRow = (r) => ({
  author: r.author,
  emoji: r.emoji,
  category: r.category,
  createdAt: Number(r.created_at) || 0,
});
const customFromRow = (r) => formatCustomQuestionRow(r, { publicOnly: true });

const HELP_PUBLIC_COLUMNS = "request_id, q_id, text, status, created_at, updated_at, resolved_at";
const helpRequestPublicFromRow = (r, followerCount = 0) => ({
  requestId: r.request_id,
  text: typeof r.text === "string" ? r.text : "",
  status: r.status === "resolved" ? "resolved" : "open",
  followerCount: Math.max(0, Number(followerCount) || 0),
  createdAt: Number(r.created_at) || 0,
  updatedAt: Number(r.updated_at) || 0,
  resolvedAt: Number(r.resolved_at) || 0,
});
const helpNotificationFromRow = (r) => ({
  notifId: r.notif_id,
  qId: r.q_id,
  requestId: r.request_id || "",
  eventType: r.event_type === "reply" ? "reply" : "note",
  actorName: r.actor_name || "אנונימי",
  actorEmoji: r.actor_emoji || "💬",
  createdAt: Number(r.created_at) || 0,
  readAt: Number(r.read_at) || 0,
});

// Everything except community questions, which have their own version and cache.
async function fetchCommunityData(db) {
  const [notesRes, noteRepliesRes, probsRes, problemFlagsRes, overridesRes, helpReqsRes, helpFollowsRes] = await Promise.all([
    db.prepare(`SELECT ${NOTE_COLUMNS} FROM community_notes`).all(),
    db.prepare(`SELECT ${REPLY_COLUMNS} FROM note_replies ORDER BY created_at ASC`).all(),
    db.prepare(`SELECT ${PROBLEM_COLUMNS} FROM community_problems`).all(),
    db.prepare(`SELECT ${FLAG_COLUMNS} FROM problem_flags`).all(),
    db.prepare(`SELECT ${OVERRIDE_COLUMNS} FROM question_overrides`).all(),
    db.prepare(`SELECT ${HELP_PUBLIC_COLUMNS} FROM help_requests`).all().catch(() => ({ results: [] })),
    db.prepare("SELECT request_id, COUNT(*) AS cnt FROM help_follows GROUP BY request_id").all().catch(() => ({ results: [] })),
  ]);

  const notes = {};
  for (const r of notesRes.results || []) {
    if (!notes[r.q_id]) notes[r.q_id] = {};
    notes[r.q_id][r.user_id] = noteFromRow(r);
  }

  const noteReplies = {};
  for (const r of noteRepliesRes.results || []) {
    if (!notes[r.q_id]?.[r.note_user_id]) continue;
    if (!noteReplies[r.q_id]) noteReplies[r.q_id] = {};
    if (!noteReplies[r.q_id][r.note_user_id]) noteReplies[r.q_id][r.note_user_id] = [];
    noteReplies[r.q_id][r.note_user_id].push(replyFromRow(r));
  }

  const problems = {};
  for (const r of probsRes.results || []) {
    if (!problems[r.q_id]) problems[r.q_id] = {};
    problems[r.q_id][r.user_id] = problemFromRow(r);
  }

  const problemFlags = {};
  for (const r of problemFlagsRes.results || []) {
    if (!problems[r.q_id]?.[r.problem_user_id]) continue;
    if (!problemFlags[r.q_id]) problemFlags[r.q_id] = {};
    if (!problemFlags[r.q_id][r.problem_user_id]) problemFlags[r.q_id][r.problem_user_id] = {};
    problemFlags[r.q_id][r.problem_user_id][r.flagger_user_id] = flagFromRow(r);
  }

  const overrides = {};
  for (const r of overridesRes.results || []) {
    overrides[r.q_id] = formatOverrideRow(r);
  }

  const followerCounts = new Map();
  for (const r of helpFollowsRes.results || []) {
    followerCounts.set(r.request_id, Number(r.cnt) || 0);
  }
  const helpRequests = {};
  for (const r of helpReqsRes.results || []) {
    if (!helpRequests[r.q_id]) helpRequests[r.q_id] = {};
    // Strictly anonymous: never expose user_id, author, or emoji in public helpRequests.
    helpRequests[r.q_id][r.request_id] = helpRequestPublicFromRow(r, followerCounts.get(r.request_id) || 0);
  }

  return { notes, noteReplies, problems, problemFlags, overrides, helpRequests };
}

async function getCachedCustomQuestions(db, version) {
  const safeVersion = Number(version) || 0;
  if (safeVersion > 0 && customQuestionsCache.version === safeVersion && customQuestionsCache.items) {
    return customQuestionsCache.items;
  }
  const epochBefore = customQuestionsInvalidationEpoch;
  const res = await db.prepare(APPROVED_CUSTOM_SQL).all().catch(() => null);
  if (!res) return [];
  const items = (res.results || []).map(customFromRow);
  if (safeVersion > 0 && epochBefore === customQuestionsInvalidationEpoch && safeVersion >= customQuestionsCache.version) {
    customQuestionsCache = {
      version: safeVersion,
      items,
      responseJson: JSON.stringify({ ok: true, version: safeVersion, items }),
    };
  }
  return items;
}

async function getAtomicCustomQuestionsSnapshot(db, expectedVersion = 0) {
  if (
    expectedVersion > 0 &&
    customQuestionsCache.version === expectedVersion &&
    customQuestionsCache.responseJson
  ) {
    return customQuestionsCache;
  }
  const epochBefore = customQuestionsInvalidationEpoch;
  const [meta, all] = await db.batch([
    db.prepare("SELECT custom_questions_version FROM sync_meta WHERE id = 1"),
    db.prepare(APPROVED_CUSTOM_SQL),
  ]);
  const version = Number(meta.results?.[0]?.custom_questions_version) || 0;
  const items = (all.results || []).map(customFromRow);
  const responseJson = JSON.stringify({ ok: true, version, items });
  const snapshot = { version, items, responseJson };
  if (version > 0 && epochBefore === customQuestionsInvalidationEpoch && version >= customQuestionsCache.version) {
    customQuestionsCache = snapshot;
  }
  return snapshot;
}

// Only what changed between `since` and `current`; null means "send everything".
// An entry that is null was deleted.
async function buildCommunityDelta(db, since, current) {
  if (!(since > 0) || current <= since || current - since > DELTA_MAX_CHANGES) return null;
  const [nonCustomLog, customVersionsRes] = await db
    .batch([
      db
        .prepare(
          `SELECT version, kind, q_id, owner_user_id FROM community_changes
           WHERE version > ? AND version <= ? AND kind NOT IN ('custom', 'custom_full')
           LIMIT ${DELTA_MAX_CHANGES + 1}`
        )
        .bind(since, current),
      db
        .prepare(
          `SELECT COUNT(DISTINCT version) AS cnt FROM community_changes
           WHERE version > ? AND version <= ? AND kind IN ('custom', 'custom_full')`
        )
        .bind(since, current),
    ])
    .catch(() => [null, null]);
  if (!nonCustomLog || !customVersionsRes) return null;
  const rows = nonCustomLog.results || [];
  if (rows.length > DELTA_MAX_CHANGES) return null;
  if (rows.some((r) => r.kind === "full")) return null;
  // Every version in the range must be logged (old Worker, pruning, failed write).
  const nonCustomVersions = new Set(rows.map((r) => Number(r.version))).size;
  const customVersions = Number(customVersionsRes.results?.[0]?.cnt) || 0;
  if (nonCustomVersions + customVersions !== current - since) return null;

  const pairs = (kind) => [
    ...new Map(
      rows.filter((r) => r.kind === kind).map((r) => [JSON.stringify([r.q_id, r.owner_user_id]), [r.q_id, r.owner_user_id]])
    ).values(),
  ];
  const notePairs = pairs("note");
  const problemPairs = pairs("problem");
  const helpPairs = pairs("help");
  const helpRequestIds = [...new Set(helpPairs.map(([, reqId]) => reqId).filter(Boolean))];
  const overrideIds = [...new Set(rows.filter((r) => r.kind === "override").map((r) => r.q_id))];
  const byPair = (table, columns, ownerColumn, list, order = "") =>
    list.length === 0
      ? Promise.resolve([])
      : db
          .prepare(
            `SELECT ${columns} FROM ${table}
             WHERE (q_id, ${ownerColumn}) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?))${order}`
          )
          .bind(JSON.stringify(list))
          .all()
          .then((res) => res.results || []);

  const [noteRows, replyRows, problemRows, flagRows, overrideRows, helpRows, helpFollowCountRows] = await Promise.all([
    byPair("community_notes", NOTE_COLUMNS, "user_id", notePairs),
    byPair("note_replies", REPLY_COLUMNS, "note_user_id", notePairs, " ORDER BY created_at ASC"),
    byPair("community_problems", PROBLEM_COLUMNS, "user_id", problemPairs),
    byPair("problem_flags", FLAG_COLUMNS, "problem_user_id", problemPairs),
    overrideIds.length === 0
      ? Promise.resolve([])
      : db
          .prepare(`SELECT ${OVERRIDE_COLUMNS} FROM question_overrides WHERE q_id IN (SELECT value FROM json_each(?))`)
          .bind(JSON.stringify(overrideIds))
          .all()
          .then((res) => res.results || []),
    helpRequestIds.length === 0
      ? Promise.resolve([])
      : db
          .prepare(`SELECT ${HELP_PUBLIC_COLUMNS} FROM help_requests WHERE request_id IN (SELECT value FROM json_each(?))`)
          .bind(JSON.stringify(helpRequestIds))
          .all()
          .then((res) => res.results || []),
    helpRequestIds.length === 0
      ? Promise.resolve([])
      : db
          .prepare("SELECT request_id, COUNT(*) AS cnt FROM help_follows WHERE request_id IN (SELECT value FROM json_each(?)) GROUP BY request_id")
          .bind(JSON.stringify(helpRequestIds))
          .all()
          .then((res) => res.results || []),
  ]);

  const delta = { since, notes: {}, noteReplies: {}, problems: {}, problemFlags: {}, overrides: {}, helpRequests: {} };
  const put = (target, qId, owner, value) => {
    (target[qId] || (target[qId] = {}))[owner] = value;
  };
  for (const [qId, owner] of notePairs) {
    const note = noteRows.find((r) => r.q_id === qId && r.user_id === owner);
    put(delta.notes, qId, owner, note ? noteFromRow(note) : null);
    const thread = note ? replyRows.filter((r) => r.q_id === qId && r.note_user_id === owner).map(replyFromRow) : [];
    put(delta.noteReplies, qId, owner, thread.length ? thread : null);
  }
  for (const [qId, owner] of problemPairs) {
    const problem = problemRows.find((r) => r.q_id === qId && r.user_id === owner);
    put(delta.problems, qId, owner, problem ? problemFromRow(problem) : null);
    const flags = {};
    if (problem) {
      for (const r of flagRows) {
        if (r.q_id === qId && r.problem_user_id === owner) flags[r.flagger_user_id] = flagFromRow(r);
      }
    }
    put(delta.problemFlags, qId, owner, Object.keys(flags).length ? flags : null);
  }
  for (const qId of overrideIds) {
    const row = overrideRows.find((r) => r.q_id === qId);
    delta.overrides[qId] = row ? formatOverrideRow(row) : null;
  }
  const helpFollowCounts = new Map(helpFollowCountRows.map((r) => [r.request_id, Number(r.cnt) || 0]));
  for (const [qId, requestId] of helpPairs) {
    const row = helpRows.find((r) => r.request_id === requestId && r.q_id === qId);
    // Strictly anonymous public shape.
    put(delta.helpRequests, qId, requestId, row ? helpRequestPublicFromRow(row, helpFollowCounts.get(requestId) || 0) : null);
  }
  return delta;
}

async function getCachedCommunityData(db, version) {
  const safeVersion = Number(version) || 0;
  if (safeVersion > 0 && communityCache.version === safeVersion && communityCache.data) {
    return communityCache.data;
  }
  const epochBefore = communityInvalidationEpoch;
  const data = await fetchCommunityData(db);
  if (safeVersion > 0 && epochBefore === communityInvalidationEpoch && safeVersion >= communityCache.version) {
    communityCache = { version: safeVersion, data };
  }
  return data;
}

async function handleBootstrap(env, request = null) {
  const wantsSlim = request ? new URL(request.url).searchParams.get("cq") === "1" : false;
  const now = Date.now();
  const [syncMeta, takenNames, onlineUsers, customIdentities, r2Status] = await Promise.all([
    getCachedSyncMetaState(env.DB, now),
    getCachedTakenNamesMap(env.DB, now),
    getCachedOnlineUsersList(env.DB, now),
    getCachedCustomIdentitiesList(env.DB, now),
    getCachedR2QuotaStatus(env.DB, now),
  ]);
  const communityVersion = syncMeta.communityVersion;
  const customQuestionsVersion = syncMeta.customQuestionsVersion;
  const slim = wantsSlim && customQuestionsVersion > 0;
  const [communityData, customQuestions] = await Promise.all([
    getCachedCommunityData(env.DB, communityVersion),
    slim ? Promise.resolve(null) : getCachedCustomQuestions(env.DB, customQuestionsVersion),
  ]);

  return jsonResponse({
    ok: true,
    simplePost: true,
    communityVersion,
    ...communityData,
    ...(slim ? { customQuestionsVersion } : { customQuestions }),
    noteImagesBaseUrl: getNoteImagesBaseUrl(env),
    r2QuotaBlocked: Boolean(r2Status?.blocked),
    r2QuotaReason: r2Status?.blockedReason || "",
    takenNames,
    customIdentities,
    onlineUsers,
    announcement: syncMeta.announcement,
    serverTime: now,
  });
}

function formatPollIdentity(identity) {
  return {
    userId: identity.user_id,
    name: identity.name,
    emoji: identity.emoji,
    category: identity.category,
    adminRenamedAt: Number(identity.admin_renamed_at) || 0,
    role: normalizeUserRole(identity.role),
    hasSyncCode: Boolean(identity.sync_code_hash),
  };
}

// The shared part of /api/poll and of a progress save that carries `sync`.
// announcementId null means the client did not say which one it shows.
async function buildSyncPayload(env, syncMeta, client, now) {
  const serverCommunityVersion = syncMeta.communityVersion;
  const communityChanged = serverCommunityVersion !== client.communityVersion;
  const activeAnn = syncMeta.announcement;
  const activeAnnId = activeAnn ? activeAnn.id : "";
  const announcementChanged = client.announcementId === null || activeAnnId !== client.announcementId;
  const slim = client.slimCustom && syncMeta.customQuestionsVersion > 0;

  const payload = {
    ok: true,
    serverTime: now,
    communityVersion: serverCommunityVersion,
    communityChanged,
    announcementId: activeAnnId,
    announcementChanged,
    onlineUsers: await getCachedOnlineUsersList(env.DB, now),
  };
  if (slim) payload.customQuestionsVersion = syncMeta.customQuestionsVersion;
  if (announcementChanged) payload.announcement = activeAnn;
  if (!communityChanged) return payload;

  const delta = client.delta && slim
    ? await buildCommunityDelta(env.DB, client.communityVersion, serverCommunityVersion)
    : null;
  if (delta) {
    payload.communityDelta = delta;
    return payload;
  }
  const [data, customQuestions] = await Promise.all([
    getCachedCommunityData(env.DB, serverCommunityVersion),
    slim ? Promise.resolve(null) : getCachedCustomQuestions(env.DB, syncMeta.customQuestionsVersion),
  ]);
  Object.assign(payload, data);
  if (!slim) payload.customQuestions = customQuestions;
  return payload;
}

function parseClientVersion(raw) {
  return Math.max(0, Number.parseInt(String(raw ?? "0"), 10) || 0);
}

async function handlePoll(request, env) {
  const url = new URL(request.url);
  let body = null;
  if (request.method.toUpperCase() === "POST") {
    body = await readJsonBody(request);
    if (!body) return errorResponse("Invalid JSON", 400);
  }
  // Simple POST clients send JSON body (no CORS preflight); older clients use
  // headers or query string.
  const param = (header, query, bodyKey = query) => {
    if (body && Object.prototype.hasOwnProperty.call(body, bodyKey) && body[bodyKey] !== undefined && body[bodyKey] !== null) {
      return String(body[bodyKey]);
    }
    const value = request.headers.get(header);
    return value !== null ? value : url.searchParams.get(query);
  };
  const clientProgressVersion = parseClientVersion(param("X-Progress-Version", "progressVersion"));
  const rawAnnouncementId = param("X-Announcement-Id", "announcementId");
  const client = {
    communityVersion: parseClientVersion(param("X-Community-Version", "communityVersion")),
    announcementId: rawAnnouncementId === null ? null : String(rawAnnouncementId).trim(),
    slimCustom: param("X-Custom-Questions", "cq") === "1",
    delta: param("X-Delta", "delta") === "1",
  };
  const rawTouchPresence = param("X-Touch-Presence", "touchPresence");
  const touchPresence = rawTouchPresence !== "0" && body?.touchPresence !== false;

  const userId = String(body?.userId || request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(body?.clientSecret || request.headers.get("X-Client-Secret") || "");
  const hasAuthHeaders = Boolean(userId && clientSecret);
  const hasAdminAuthHeader = Boolean((request.headers.get("Authorization") || "").trim());

  const now = Date.now();
  const [syncMeta, auth, adminAuth] = await Promise.all([
    getCachedSyncMetaState(env.DB, now),
    hasAuthHeaders ? verifyExistingClientSecret(env.DB, userId, clientSecret, { touchPresence }) : Promise.resolve(null),
    hasAdminAuthHeader ? verifyAdminToken(request, env, { touchPresence }) : Promise.resolve(null),
  ]);

  const [payload, progressRow, helpMine] = await Promise.all([
    buildSyncPayload(env, syncMeta, client, now),
    auth && auth.ok
      ? env.DB
          .prepare(
            `SELECT
               version,
               updated_at,
               CASE WHEN version != ? THEN progress_json ELSE NULL END AS progress_json
             FROM user_progress
             WHERE user_id = ?`
          )
          .bind(clientProgressVersion, userId)
          .first()
      : Promise.resolve(null),
    auth && auth.ok
      ? fetchUserHelpState(env.DB, userId).catch(() => ({ owned: {}, followed: [], notifications: [], unreadCount: 0 }))
      : Promise.resolve(null),
  ]);

  if (hasAdminAuthHeader && adminAuth) {
    payload.adminSessionValid = Boolean(adminAuth.valid);
    if (adminAuth.valid) {
      payload.adminSessionId = adminAuth.sessionId || null;
      payload.adminExpiresAt = adminAuth.expiresAt || 0;
    }
  }

  if (hasAuthHeaders && auth) {
    if (!auth.ok) {
      if (auth.blocked) {
        payload.progressStatus = 403;
        payload.blocked = true;
        payload.blockedReason = auth.blockedReason || "";
        payload.progressChanged = false;
        payload.progressError = auth.error;
      } else if (auth.status === 404) {
        payload.progressStatus = 200;
        payload.progressChanged = false;
        payload.progressVersion = 0;
        payload.progressUpdatedAt = 0;
        payload.hasServerProgress = false;
      } else {
        payload.progressStatus = auth.status;
        payload.progressChanged = false;
        payload.progressError = auth.error;
      }
    } else {
      if (auth.identity) {
        payload.identity = formatPollIdentity(auth.identity);
      }
      if (helpMine) {
        payload.helpMine = helpMine;
      }
      if (!progressRow) {
        payload.progressStatus = 200;
        payload.progressChanged = false;
        payload.progressVersion = 0;
        payload.progressUpdatedAt = 0;
        payload.hasServerProgress = false;
      } else {
        const serverProgressVersion = Number(progressRow.version) || 1;
        const progressChanged = serverProgressVersion !== clientProgressVersion;
        payload.progressStatus = 200;
        payload.progressChanged = progressChanged;
        payload.progressVersion = serverProgressVersion;
        payload.progressUpdatedAt = Number(progressRow.updated_at) || 0;
        payload.hasServerProgress = true;
        if (progressChanged) {
          payload.progress = parseJsonSafe(progressRow.progress_json, {});
        }
      }
    }
  }

  return jsonResponse(payload);
}

// Public, header-free and versioned in the URL so the browser can cache it.
async function handlePublicCustomQuestions(request, env) {
  const url = new URL(request.url);
  const wanted = parseClientVersion(url.searchParams.get("v"));
  const since = parseClientVersion(url.searchParams.get("since"));
  const now = Date.now();
  const readVersion = env.DB.prepare("SELECT custom_questions_version FROM sync_meta WHERE id = 1");
  const makeHeaders = (version) => ({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": wanted > 0 && wanted === version ? "public, max-age=31536000, immutable" : "no-store",
    ...CORS_HEADERS,
  });
  const reply = (version, body) =>
    new Response(JSON.stringify({ ok: true, version, ...body }), {
      status: 200,
      headers: makeHeaders(version),
    });
  const replySnapshot = (snapshot) =>
    new Response(snapshot.responseJson, {
      status: 200,
      headers: makeHeaders(snapshot.version),
    });

  // Lightweight version check via syncMetaCache; bypass cache only if the caller
  // knows a newer version or asks for a delta at/above our cached version.
  const cachedMeta = await getCachedSyncMetaState(env.DB, now);
  let version = cachedMeta.customQuestionsVersion;
  if (!(version > 0) || (wanted > 0 && wanted > version) || (since > 0 && since >= version)) {
    const row = await readVersion.first().catch(() => null);
    version = Number(row?.custom_questions_version) || version || 0;
  }

  // Already up to date: 0 reads from custom_questions or community_changes.
  if (since > 0 && version > 0 && version === since) {
    return reply(version, { since, items: [], removed: [] });
  }

  // Two-phase delta: validate continuity in community_changes BEFORE touching custom_questions.
  if (since > 0 && version > since && version - since <= DELTA_MAX_CHANGES) {
    try {
      const log = await env.DB
        .prepare(
          `SELECT custom_version, kind, q_id FROM community_changes
           WHERE custom_version > ? AND custom_version <= ?
           ORDER BY custom_version
           LIMIT ${DELTA_MAX_CHANGES + 1}`
        )
        .bind(since, version)
        .all();
      const rows = log.results || [];
      const continuous =
        rows.length > 0 &&
        rows.length <= DELTA_MAX_CHANGES &&
        !rows.some((r) => r.kind === "full" || r.kind === "custom_full") &&
        new Set(rows.map((r) => Number(r.custom_version))).size === version - since;
      if (continuous) {
        const qIds = [...new Set(rows.filter((r) => r.kind === "custom" && r.q_id).map((r) => r.q_id))];
        const [meta, changed] = await env.DB.batch([
          readVersion,
          qIds.length > 0
            ? env.DB
                .prepare(
                  `SELECT ${CUSTOM_PUBLIC_COLUMNS} FROM custom_questions
                   WHERE status = 'approved'
                     AND q_id IN (SELECT value FROM json_each(?))`
                )
                .bind(JSON.stringify(qIds))
            : env.DB.prepare("SELECT 1 WHERE 0"),
        ]);
        const metaVersion = Number(meta.results?.[0]?.custom_questions_version) || 0;
        if (metaVersion === version) {
          const items = (changed.results || []).map(customFromRow);
          const kept = new Set(items.map((q) => q.id));
          const removed = qIds.filter((id) => !kept.has(id));
          return reply(version, { since, items, removed });
        }
        version = metaVersion;
      }
    } catch {
      /* no change log yet: fall through to the full list */
    }
  }

  const snapshot = await getAtomicCustomQuestionsSnapshot(env.DB, version);
  return replySnapshot(snapshot);
}

async function handleOnlineUsers(env) {
  const now = Date.now();
  const onlineUsers = await getCachedOnlineUsersList(env.DB, now);
  return jsonResponse({
    ok: true,
    onlineUsers,
    windowMs: ONLINE_WINDOW_MS,
    serverTime: now,
  });
}

function updateLeaderboardCacheForUser(userId, identity, solvedCount, now = Date.now()) {
  if (!leaderboardCache.entries || !userId) return;
  const idx = leaderboardCache.entries.findIndex((e) => e.userId === userId);
  if (idx >= 0) {
    const entry = leaderboardCache.entries[idx];
    entry.solvedCount = solvedCount;
    entry.lastSeenAt = Math.max(Number(entry.lastSeenAt) || 0, now);
    if (solvedCount <= 0 && (Number(entry.notesCount) || 0) <= 0) {
      leaderboardCache.entries.splice(idx, 1);
    }
  } else if (solvedCount > 0 && identity && identity.name && Number(identity.blocked) !== 1) {
    leaderboardCache.entries.push({
      userId,
      name: identity.name,
      emoji: String(identity.emoji || "👤").trim(),
      category: String(identity.category || "").trim(),
      solvedCount,
      notesCount: 0,
      lastSeenAt: now,
    });
  }
}

function noteRowCountsForLeaderboard(row) {
  if (!row) return false;
  if (typeof row.text === "string" && row.text.trim()) return true;
  return parseNoteImagesJson(row.images_json).length > 0;
}

function adjustLeaderboardNotesInCache(userId, delta, profile = null, now = Date.now()) {
  leaderboardInvalidationEpoch += 1;
  if (!leaderboardCache.entries || !userId || !delta) return;
  const idx = leaderboardCache.entries.findIndex((e) => e.userId === userId);
  if (idx >= 0) {
    const entry = leaderboardCache.entries[idx];
    const nextCount = Math.max(0, (Number(entry.notesCount) || 0) + delta);
    entry.notesCount = nextCount;
    if (delta > 0) {
      entry.lastSeenAt = Math.max(Number(entry.lastSeenAt) || 0, now);
    }
    if (nextCount <= 0 && (Number(entry.solvedCount) || 0) <= 0) {
      leaderboardCache.entries.splice(idx, 1);
    }
  } else if (delta > 0 && profile && profile.name) {
    leaderboardCache.entries.push({
      userId,
      name: profile.name,
      emoji: String(profile.emoji || "👤").trim(),
      category: String(profile.category || "").trim(),
      solvedCount: 0,
      notesCount: delta,
      lastSeenAt: now,
    });
  }
}

function countSolvedAttempts(prog) {
  return prog?.attempts && typeof prog.attempts === "object" && !Array.isArray(prog.attempts)
    ? Object.keys(prog.attempts).length
    : 0;
}

function updateLeaderboardCatInCache(userId, cat) {
  leaderboardInvalidationEpoch += 1;
  if (!leaderboardCache.entries || !userId) return;
  const entry = leaderboardCache.entries.find((e) => e.userId === userId);
  if (entry) {
    entry.cat = cat;
  }
}

async function fetchLeaderboardBaseEntries(db) {
  const buildQuery = ({ withSolvedCount, withCats }) => `
    WITH notes_agg AS (
      SELECT
        user_id,
        COUNT(*) AS cnt,
        MAX(updated_at) AS max_updated_at
      FROM community_notes
      WHERE TRIM(text) != ''
         OR (images_json IS NOT NULL AND images_json != '' AND images_json != '[]')
      GROUP BY user_id
    )
    SELECT
      i.user_id AS userId,
      i.name,
      i.emoji,
      i.category,
      i.last_seen_at AS lastSeenAt,
      ${withSolvedCount ? "up.solved_count AS solvedCount, CASE WHEN up.solved_count >= 0 THEN NULL ELSE up.progress_json END AS progressJson" : "NULL AS solvedCount, up.progress_json AS progressJson"},
      COALESCE(n.cnt, 0) AS notesCount,
      ${withCats ? "cp.level AS catLevel, cp.equipped_json AS catEquippedJson" : "NULL AS catLevel, NULL AS catEquippedJson"}
    FROM identities i
    LEFT JOIN user_progress up
      ON i.user_id = up.user_id
    LEFT JOIN notes_agg n
      ON i.user_id = n.user_id
    ${withCats ? "LEFT JOIN cat_profiles cp ON i.user_id = cp.user_id" : ""}
    WHERE i.name != ''
      AND COALESCE(i.blocked, 0) = 0
      AND i.user_id NOT IN (SELECT user_id FROM blocked_users)
    UNION ALL
    SELECT
      ? AS userId,
      ? AS name,
      ? AS emoji,
      ? AS category,
      n.max_updated_at AS lastSeenAt,
      NULL AS solvedCount,
      NULL AS progressJson,
      n.cnt AS notesCount,
      NULL AS catLevel,
      NULL AS catEquippedJson
    FROM notes_agg n
    WHERE n.user_id = ?
      AND n.cnt > 0
      AND NOT EXISTS (SELECT 1 FROM identities i WHERE i.user_id = ?)`;

  const runQuery = (opts) =>
    db
      .prepare(buildQuery(opts))
      .bind(
        DR_HATUL_NOTE_USER_ID,
        DR_HATUL_NOTE_AUTHOR,
        DR_HATUL_NOTE_EMOJI,
        DR_HATUL_NOTE_CATEGORY,
        DR_HATUL_NOTE_USER_ID,
        DR_HATUL_NOTE_USER_ID
      )
      .all();

  let withSolvedCount = true;
  let withCats = true;
  let results;
  while (true) {
    try {
      ({ results } = await runQuery({ withSolvedCount, withCats }));
      break;
    } catch (err) {
      const msg = String(err?.message || err);
      if (withSolvedCount && /(no such column|has no column named).*solved_count/i.test(msg)) {
        withSolvedCount = false;
        continue;
      }
      if (withCats && /no such table.*cat_profiles/i.test(msg)) {
        withCats = false;
        continue;
      }
      throw err;
    }
  }

  const entries = [];
  for (const r of results || []) {
    let solvedCount;
    if (r.solvedCount !== null && r.solvedCount !== undefined && Number(r.solvedCount) >= 0) {
      solvedCount = Number(r.solvedCount);
    } else {
      const parsed = r.progressJson ? parseJsonSafe(r.progressJson, null) : null;
      solvedCount = countSolvedAttempts(parsed);
    }
    const notesCount = Number(r.notesCount) || 0;
    if (solvedCount <= 0 && notesCount <= 0) continue;
    const catEquipped = r.catEquippedJson ? parseJsonSafe(r.catEquippedJson, null) : null;
    const catLevel = Number(r.catLevel);
    const cat =
      catEquipped && typeof catEquipped === "object" && Number.isInteger(catLevel) && catLevel >= 1
        ? { level: catLevel, equipped: catEquipped }
        : null;
    entries.push({
      userId: r.userId,
      name: r.name,
      emoji: String(r.emoji || "👤").trim(),
      category: String(r.category || "").trim(),
      solvedCount,
      notesCount,
      lastSeenAt: Number(r.lastSeenAt) || 0,
      cat,
    });
  }

  return entries;
}

async function getCachedLeaderboardBaseEntries(db, now = Date.now()) {
  if (
    leaderboardCache.entries &&
    now - leaderboardCache.fetchedAt < LEADERBOARD_CACHE_TTL_MS
  ) {
    return leaderboardCache.entries;
  }
  const epochBefore = leaderboardInvalidationEpoch;
  const entries = await fetchLeaderboardBaseEntries(db);
  if (epochBefore === leaderboardInvalidationEpoch) {
    leaderboardCache = { entries, fetchedAt: Date.now() };
  }
  return entries;
}

async function handleLeaderboard(env, sortBy = "answers") {
  const now = Date.now();
  const baseEntries = await getCachedLeaderboardBaseEntries(env.DB, now);
  const entries = baseEntries.map((entry) => ({
    ...entry,
    isOnline:
      entry.userId === DR_HATUL_NOTE_USER_ID
        ? false
        : now - entry.lastSeenAt <= ONLINE_WINDOW_MS,
  }));

  entries.sort((a, b) => {
    if (sortBy === "notes") {
      return (
        b.notesCount - a.notesCount ||
        b.solvedCount - a.solvedCount ||
        b.lastSeenAt - a.lastSeenAt ||
        a.name.localeCompare(b.name, "he")
      );
    }
    return (
      b.solvedCount - a.solvedCount ||
      b.notesCount - a.notesCount ||
      b.lastSeenAt - a.lastSeenAt ||
      a.name.localeCompare(b.name, "he")
    );
  });

  return jsonResponse({
    ok: true,
    sort: sortBy === "notes" ? "notes" : "answers",
    entries,
    totalParticipants: entries.length,
    serverTime: now,
  });
}

async function handleIdentityPing(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const name = String(body.name || "").trim();
  const emoji = String(body.emoji || "").trim();
  const category = String(body.category || "").trim();
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  if (!userId || userId.length > 80 || !name || name.length > 64 || !emoji) {
    return errorResponse("Missing required identity fields", 400);
  }
  if (!clientSecret || clientSecret.length < 8 || clientSecret.length > 256) {
    return errorResponse("Missing or invalid clientSecret", 403);
  }

  const secretHash = await sha256Hex(clientSecret);
  const existing = await env.DB
    .prepare(
      `SELECT user_id, name, emoji, category, client_secret_hash, sync_code_hash,
              blocked, blocked_at, blocked_reason, admin_renamed_at, COALESCE(role, 'user') AS role
       FROM identities WHERE user_id = ?`
    )
    .bind(userId)
    .first();

  const blockInfo = await getBlockedStatus(env.DB, userId, existing);
  if (blockInfo.blocked) {
    const blockedRes = buildBlockedErrorResult(blockInfo);
    return errorResponse(blockedRes.error, 403, {
      blocked: true,
      blockedReason: blockedRes.blockedReason,
    });
  }

  let matchedDeviceSecret = false;
  if (existing && !existing.client_secret_hash) {
    return errorResponse("Forbidden: unclaimed identity cannot be accessed", 403);
  }
  if (existing && existing.client_secret_hash && existing.client_secret_hash !== secretHash) {
    const devRow = await env.DB
      .prepare("SELECT secret_hash FROM user_device_secrets WHERE secret_hash = ? AND user_id = ?")
      .bind(secretHash, userId)
      .first();
    if (!devRow) {
      return errorResponse("Forbidden: clientSecret mismatch", 403);
    }
    matchedDeviceSecret = true;
  }

  const now = Date.now();
  const effectiveRole = normalizeUserRole(existing?.role);
  let effectiveIdentity = { userId, name, emoji, category, adminRenamedAt: 0, role: effectiveRole, hasSyncCode: false };

  if (existing) {
    // Never let a heartbeat/ping from a device with a stale cached nickname
    // overwrite the canonical identity name stored on the server.
    // Renames must go through /api/identities/change-name or admin rename.
    const upd = await env.DB
      .prepare(
        `UPDATE identities
         SET client_secret_hash = COALESCE(client_secret_hash, ?), last_seen_at = ?
         WHERE user_id = ? AND (client_secret_hash IS NULL OR COALESCE(last_seen_at, 0) <= ?)`
      )
      .bind(secretHash, now, userId, now - PRESENCE_TOUCH_INTERVAL_MS)
      .run();
    if ((upd?.meta?.changes ?? 0) > 0) {
      invalidateOnlineUsersCache();
    }
    if (matchedDeviceSecret) {
      await env.DB
        .prepare("UPDATE user_device_secrets SET last_seen_at = ? WHERE secret_hash = ? AND COALESCE(last_seen_at, 0) <= ?")
        .bind(now, secretHash, now - PRESENCE_TOUCH_INTERVAL_MS)
        .run();
    }
    effectiveIdentity = {
      userId: existing.user_id,
      name: existing.name,
      emoji: existing.emoji,
      category: existing.category || "",
      adminRenamedAt: Number(existing.admin_renamed_at) || 0,
      role: effectiveRole,
      hasSyncCode: Boolean(existing.sync_code_hash),
    };
  } else {
    const conflictRow = await env.DB
      .prepare("SELECT user_id FROM identities WHERE name = ? AND user_id != ?")
      .bind(name, userId)
      .first();

    if (conflictRow) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames }, 409);
    }

    await env.DB
      .prepare(
        `INSERT INTO identities (user_id, name, emoji, category, client_secret_hash, first_seen_at, last_seen_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(userId, name, emoji, category, secretHash, now, now)
      .run();
    invalidateLeaderboardCache();
    invalidateOnlineUsersCache();
    invalidateTakenNamesCache();
  }

  const onlineUsers = await getCachedOnlineUsersList(env.DB, now);
  return jsonResponse({
    ok: true,
    conflict: false,
    identity: effectiveIdentity,
    lastSeenAt: now,
    onlineUsers,
    serverTime: now,
  });
}

async function handleGetTakenNames(env) {
  const now = Date.now();
  const [takenNames, customIdentities] = await Promise.all([
    getTakenNamesMap(env.DB),
    getCachedCustomIdentitiesList(env.DB, now),
  ]);
  return jsonResponse({
    ok: true,
    takenNames,
    customIdentities,
    serverTime: now,
  });
}

async function handleIdentityChangeName(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const newName = String(body.name || "").trim();
  const newEmoji = String(body.emoji || "").trim();
  const newCategory = String(body.category || "").trim();
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  if (!userId || userId.length > 80 || !newName || newName.length > 64 || !newEmoji || newEmoji.length > 16 || newCategory.length > 48) {
    return errorResponse("נתוני כינוי לא תקינים", 400);
  }
  if (!clientSecret || clientSecret.length < 8 || clientSecret.length > 256) {
    return errorResponse("Missing or invalid clientSecret", 403);
  }

  const secretHash = await sha256Hex(clientSecret);
  const existing = await env.DB
    .prepare(
      `SELECT user_id, name, emoji, category, client_secret_hash,
              blocked, blocked_at, blocked_reason, admin_renamed_at, COALESCE(role, 'user') AS role
       FROM identities WHERE user_id = ?`
    )
    .bind(userId)
    .first();

  const blockInfo = await getBlockedStatus(env.DB, userId, existing);
  if (blockInfo.blocked) {
    const blockedRes = buildBlockedErrorResult(blockInfo);
    return errorResponse(blockedRes.error, 403, {
      blocked: true,
      blockedReason: blockedRes.blockedReason,
    });
  }

  let matchedDeviceSecret = false;
  if (existing && !existing.client_secret_hash) {
    return errorResponse("Forbidden: unclaimed identity cannot be accessed", 403);
  }
  if (existing && existing.client_secret_hash && existing.client_secret_hash !== secretHash) {
    const devRow = await env.DB
      .prepare("SELECT secret_hash FROM user_device_secrets WHERE secret_hash = ? AND user_id = ?")
      .bind(secretHash, userId)
      .first();
    if (!devRow) {
      return errorResponse("Forbidden: clientSecret mismatch", 403);
    }
    matchedDeviceSecret = true;
  }

  const conflictRow = await env.DB
    .prepare("SELECT user_id FROM identities WHERE name = ? AND user_id != ?")
    .bind(newName, userId)
    .first();
  if (conflictRow) {
    const takenNames = await getTakenNamesMap(env.DB);
    return jsonResponse(
      { ok: false, conflict: true, error: `הכינוי "${newName}" כבר תפוס על ידי משתמש אחר`, takenNames },
      409
    );
  }

  const now = Date.now();
  const effectiveRole = normalizeUserRole(existing?.role);

  if (!existing) {
    await env.DB
      .prepare(
        `INSERT INTO identities (user_id, name, emoji, category, client_secret_hash, first_seen_at, last_seen_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(userId, newName, newEmoji, newCategory, secretHash, now, now)
      .run();
  } else {
    const batchRes = await env.DB.batch([
      env.DB
        .prepare(
          `UPDATE identities
           SET name = ?, emoji = ?, category = ?, client_secret_hash = COALESCE(client_secret_hash, ?),
               admin_renamed_at = 0, last_seen_at = ?
           WHERE user_id = ?`
        )
        .bind(newName, newEmoji, newCategory, secretHash, now, userId),
      env.DB
        .prepare("UPDATE community_notes SET author = ?, emoji = ?, category = ? WHERE user_id = ?")
        .bind(newName, newEmoji, newCategory, userId),
      env.DB
        .prepare("UPDATE note_replies SET author = ?, emoji = ?, category = ? WHERE user_id = ?")
        .bind(newName, newEmoji, newCategory, userId),
      env.DB
        .prepare("UPDATE community_problems SET author = ?, emoji = ?, category = ? WHERE user_id = ?")
        .bind(newName, newEmoji, newCategory, userId),
      env.DB
        .prepare("UPDATE problem_flags SET author = ?, emoji = ?, category = ? WHERE flagger_user_id = ?")
        .bind(newName, newEmoji, newCategory, userId),
      env.DB
        .prepare("UPDATE user_feedback SET author = ?, emoji = ?, category = ? WHERE user_id = ?")
        .bind(newName, newEmoji, newCategory, userId),
      env.DB
        .prepare("UPDATE admin_sessions SET user_name = ?, user_emoji = ? WHERE user_id = ?")
        .bind(newName, newEmoji, userId),
    ]);

    if (matchedDeviceSecret) {
      await env.DB
        .prepare("UPDATE user_device_secrets SET last_seen_at = ? WHERE secret_hash = ?")
        .bind(now, secretHash)
        .run();
    }

    const communityChanges =
      (batchRes[1]?.meta?.changes ?? 0) +
      (batchRes[2]?.meta?.changes ?? 0) +
      (batchRes[3]?.meta?.changes ?? 0) +
      (batchRes[4]?.meta?.changes ?? 0);

    if (communityChanges > 0) {
      await bumpCommunityVersion(env.DB, null, now);
    }

    const progRow = await env.DB
      .prepare("SELECT progress_json, version FROM user_progress WHERE user_id = ?")
      .bind(userId)
      .first();
    if (progRow) {
      const parsed = parseJsonSafe(progRow.progress_json, null);
      if (parsed && typeof parsed === "object") {
        parsed.identity = {
          userId,
          name: newName,
          emoji: newEmoji,
          category: newCategory,
        };
        const serialized = JSON.stringify(parsed);
        if (!isProgressTooLarge(serialized)) {
          const nextVersion = (Number(progRow.version) || 1) + 1;
          await env.DB
            .prepare("UPDATE user_progress SET progress_json = ?, updated_at = ?, version = ? WHERE user_id = ?")
            .bind(serialized, now, nextVersion, userId)
            .run();
        }
      }
    }
  }

  invalidateLeaderboardCache();
  invalidateOnlineUsersCache();
  invalidateTakenNamesCache();

  const takenNames = await getTakenNamesMap(env.DB);
  return jsonResponse({
    ok: true,
    conflict: false,
    identity: {
      userId,
      name: newName,
      emoji: newEmoji,
      category: newCategory,
      adminRenamedAt: 0,
      role: effectiveRole,
    },
    takenNames,
    serverTime: now,
  });
}

async function handleUploadNoteImage(request, env, ctx) {
  if (!env.NOTE_IMAGES) {
    return errorResponse("אחסון תמונות (R2) אינו מוגדר בשרת", 503);
  }

  const url = new URL(request.url);
  const userId = String(request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(request.headers.get("X-Client-Secret") || "");
  const qId = String(request.headers.get("X-Question-Id") || url.searchParams.get("qId") || "").trim().slice(0, 120);
  const widthRaw = Number.parseInt(request.headers.get("X-Image-Width") || url.searchParams.get("w") || "0", 10);
  const heightRaw = Number.parseInt(request.headers.get("X-Image-Height") || url.searchParams.get("h") || "0", 10);
  const width = Number.isFinite(widthRaw) && widthRaw > 0 ? Math.min(10000, widthRaw) : 0;
  const height = Number.isFinite(heightRaw) && heightRaw > 0 ? Math.min(10000, heightRaw) : 0;

  if (!userId || !clientSecret) {
    return errorResponse("Missing authentication headers", 401);
  }

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) {
    return authFailureResponse(auth);
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > MAX_NOTE_IMAGE_BYTES) {
    return errorResponse(`התמונה גדולה מדי (מקסימום ${Math.round(MAX_NOTE_IMAGE_BYTES / 1024)} KB)`, 413);
  }

  let arrayBuf;
  try {
    arrayBuf = await request.arrayBuffer();
  } catch {
    return errorResponse("Failed to read image body", 400);
  }
  const bytes = new Uint8Array(arrayBuf);
  if (bytes.byteLength === 0) {
    return errorResponse("Empty image payload", 400);
  }
  if (bytes.byteLength > MAX_NOTE_IMAGE_BYTES) {
    return errorResponse(`התמונה גדולה מדי (מקסימום ${Math.round(MAX_NOTE_IMAGE_BYTES / 1024)} KB)`, 413);
  }

  const detected = detectImageMagic(bytes);
  if (!detected) {
    return errorResponse("סוג קובץ לא נתמך (נתמכים WebP, JPEG, PNG בלבד)", 400);
  }

  const now = Date.now();
  const r2Quota = await getCachedR2QuotaStatus(env.DB, now, bytes.byteLength);
  if (r2Quota.blocked) {
    return errorResponse(r2Quota.blockedReason, 429, {
      quotaExceeded: true,
      quotaType: r2Quota.quotaType,
    });
  }

  const oneHourAgo = now - 60 * 60 * 1000;
  const rateRow = await env.DB
    .prepare("SELECT COUNT(*) AS cnt FROM note_images WHERE user_id = ? AND created_at > ?")
    .bind(userId, oneHourAgo)
    .first();
  if ((Number(rateRow?.cnt) || 0) >= NOTE_IMAGE_UPLOAD_LIMIT_PER_HOUR) {
    return errorResponse("חרגת ממגבלת העלאת התמונות לשעה (30). נסה שוב מאוחר יותר.", 429);
  }

  const randPart = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const imageId = `ni_${now.toString(36)}_${randPart}`;
  const r2Key = `notes/${imageId}.${detected.ext}`;

  await env.NOTE_IMAGES.put(r2Key, bytes, {
    httpMetadata: {
      contentType: detected.mime,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });

  await env.DB
    .prepare(
      `INSERT INTO note_images (image_id, r2_key, user_id, q_id, mime, size_bytes, width, height, attached, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .bind(imageId, r2Key, userId, qId, detected.mime, bytes.byteLength, width, height, now)
    .run();

  setCachedNoteImageMeta(imageId, { r2Key, mime: detected.mime });
  await incrementR2MonthlyOps(env.DB, { classA: 1 }, now);

  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(cleanupOrphanNoteImages(env, now));
  }

  const image = {
    id: imageId,
    w: width,
    h: height,
    bytes: bytes.byteLength,
  };
  if (detected.ext !== "webp") {
    image.ext = detected.ext;
  }

  return jsonResponse({ ok: true, image });
}

async function handleGetNoteImage(request, env, ctx, imageId) {
  if (!env.NOTE_IMAGES) {
    return errorResponse("R2 not configured", 503);
  }
  if (!imageId || !/^[a-zA-Z0-9_-]{4,80}$/.test(imageId)) {
    return errorResponse("Invalid image ID", 400);
  }

  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(request.url, { method: "GET" });
  if (cache) {
    const cached = await cache.match(cacheKey).catch(() => null);
    if (cached) {
      const headers = new Headers(cached.headers);
      for (const [k, v] of Object.entries(CORS_HEADERS)) {
        headers.set(k, v);
      }
      return new Response(cached.body, { status: cached.status, headers });
    }
  }

  let meta = noteImageMetaCache.get(imageId) || null;
  if (!meta) {
    const metaRow = await env.DB
      .prepare("SELECT r2_key, mime FROM note_images WHERE image_id = ?")
      .bind(imageId)
      .first();
    if (!metaRow) {
      return errorResponse("Image not found", 404);
    }
    meta = { r2Key: metaRow.r2_key, mime: metaRow.mime };
    setCachedNoteImageMeta(imageId, meta);
  }

  const now = Date.now();
  const r2Quota = await getCachedR2QuotaStatus(env.DB, now);
  if (r2Quota.quotaType === "classB") {
    return errorResponse(r2Quota.blockedReason, 429, { quotaExceeded: true, quotaType: "classB" });
  }

  const obj = await env.NOTE_IMAGES.get(meta.r2Key);
  if (!obj) {
    return errorResponse("Image not found in storage", 404);
  }

  await queueR2ClassBOp(env.DB, ctx, now);

  const headers = new Headers({
    "Content-Type": meta.mime || obj.httpMetadata?.contentType || "image/webp",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    ...CORS_HEADERS,
  });
  const response = new Response(obj.body, { status: 200, headers });

  if (cache && ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
  }

  return response;
}

async function handlePutNote(request, env, qId) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const author = String(body.author || "").trim();
  const emoji = String(body.emoji || "💬").trim();
  const category = String(body.category || "").trim();
  const text = typeof body.text === "string" ? body.text : "";
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";
  const rawImages = Array.isArray(body.images) ? body.images : [];

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret, {
    name: author,
    emoji,
    category,
  });
  if (!auth.ok) {
    if (auth.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: auth.error }, 409);
    }
    return authFailureResponse(auth);
  }

  const requestedIds = [];
  for (const item of rawImages) {
    const id = typeof item === "string" ? item.trim() : String(item?.id || "").trim();
    if (!id || !/^[a-zA-Z0-9_-]{4,80}$/.test(id)) continue;
    if (!requestedIds.includes(id)) requestedIds.push(id);
    if (requestedIds.length >= MAX_NOTE_IMAGES_PER_NOTE) break;
  }

  const existingNoteRow = await env.DB
    .prepare("SELECT text, images_json, updated_at FROM community_notes WHERE q_id = ? AND user_id = ?")
    .bind(qId, userId)
    .first();
  const existingImages = parseNoteImagesJson(existingNoteRow?.images_json);
  const wasCounted = noteRowCountsForLeaderboard(existingNoteRow);
  const prevNoteUpdatedAt = Number(existingNoteRow?.updated_at) || 0;

  const trimmed = text.trim();
  if (!trimmed && requestedIds.length === 0) {
    const now = Date.now();
    const [delRes, delRepliesRes] = await env.DB.batch([
      env.DB.prepare("DELETE FROM community_notes WHERE q_id = ? AND user_id = ?").bind(qId, userId),
      env.DB.prepare("DELETE FROM note_replies WHERE q_id = ? AND note_user_id = ?").bind(qId, userId),
    ]);
    if (existingImages.length > 0) {
      await deleteNoteImagesByIds(env, existingImages.map((img) => img.id), request.url);
    }
    if ((delRes?.meta?.changes ?? 0) > 0 || (delRepliesRes?.meta?.changes ?? 0) > 0) {
      await bumpCommunityVersion(env.DB, noteChange(qId, userId), now);
      await syncDeletionToUserProgress(env.DB, userId, qId, "note", now);
      if ((delRes?.meta?.changes ?? 0) > 0 && wasCounted) {
        adjustLeaderboardNotesInCache(userId, -1, null, now);
      }
    }
    return jsonResponse({ ok: true, deleted: true });
  }

  if (text.length > 8000) {
    return errorResponse("Note is too long (max 8000 chars)", 400);
  }

  let finalImages = [];
  if (requestedIds.length > 0) {
    const placeholders = requestedIds.map(() => "?").join(",");
    const imgRowsRes = await env.DB
      .prepare(
        `SELECT image_id, user_id, mime, size_bytes, width, height
         FROM note_images
         WHERE image_id IN (${placeholders})`
      )
      .bind(...requestedIds)
      .all();
    const byId = new Map((imgRowsRes.results || []).map((r) => [r.image_id, r]));
    const existingIdsSet = new Set(existingImages.map((img) => img.id));
    for (const id of requestedIds) {
      const row = byId.get(id);
      if (!row) {
        return errorResponse("תמונה לא נמצאה בשרת", 400);
      }
      if (row.user_id !== userId && !existingIdsSet.has(id)) {
        return errorResponse("אין הרשאה לשייך תמונה זו", 403);
      }
      const ext = row.mime === "image/jpeg" ? "jpg" : row.mime === "image/png" ? "png" : "webp";
      const entry = {
        id: row.image_id,
        w: Number(row.width) || 0,
        h: Number(row.height) || 0,
        bytes: Number(row.size_bytes) || 0,
      };
      if (ext !== "webp") entry.ext = ext;
      finalImages.push(entry);
    }
  }

  const finalIdSet = new Set(finalImages.map((img) => img.id));
  const removedIds = existingImages.map((img) => img.id).filter((id) => !finalIdSet.has(id));

  const updatedAt = Date.now();
  const imagesJsonStr = JSON.stringify(finalImages);
  const stmts = [
    env.DB
      .prepare(
        `INSERT INTO community_notes (q_id, user_id, author, emoji, category, text, images_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(q_id, user_id) DO UPDATE SET
           author = excluded.author,
           emoji = excluded.emoji,
           category = excluded.category,
           text = excluded.text,
           images_json = excluded.images_json,
           updated_at = excluded.updated_at`
      )
      .bind(qId, userId, author || "אנונימי", emoji, category, text, imagesJsonStr, updatedAt),
  ];

  if (finalImages.length > 0) {
    const placeholders = finalImages.map(() => "?").join(",");
    stmts.push(
      env.DB
        .prepare(`UPDATE note_images SET attached = 1, q_id = ? WHERE image_id IN (${placeholders})`)
        .bind(qId, ...finalImages.map((img) => img.id))
    );
  }

  await env.DB.batch(stmts);

  if (removedIds.length > 0) {
    await deleteNoteImagesByIds(env, removedIds, request.url);
  }

  await bumpCommunityVersion(env.DB, noteChange(qId, userId), updatedAt);
  const willCount = Boolean(trimmed || finalImages.length > 0);
  const noteDelta = (willCount ? 1 : 0) - (wasCounted ? 1 : 0);
  if (noteDelta !== 0) {
    adjustLeaderboardNotesInCache(
      userId,
      noteDelta,
      { name: author || "אנונימי", emoji, category },
      updatedAt
    );
  }
  if (willCount) {
    await createHelpNotificationsForExplanation(env.DB, {
      qId,
      eventType: "note",
      actorUserId: userId,
      actorName: author || "אנונימי",
      actorEmoji: emoji,
      now: updatedAt,
      isEdit: wasCounted,
      prevNoteUpdatedAt,
    }).catch(() => {});
  }

  return jsonResponse({
    ok: true,
    note: { author: author || "אנונימי", emoji, category, text, images: finalImages, updatedAt },
  });
}

async function handleDeleteNote(request, env, qId) {
  const body = await readJsonBody(request);
  if (body === null) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(body.clientSecret || request.headers.get("X-Client-Secret") || "");

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) return authFailureResponse(auth);

  // Prevent creating a bogus empty identity from deleting a non-existent note, or deleting someone else's
  const existingNote = await env.DB
    .prepare("SELECT user_id, text, images_json FROM community_notes WHERE q_id = ? AND user_id = ?")
    .bind(qId, userId)
    .first();

  if (existingNote) {
    const existingImages = parseNoteImagesJson(existingNote.images_json);
    const wasCounted = noteRowCountsForLeaderboard(existingNote);
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM community_notes WHERE q_id = ? AND user_id = ?").bind(qId, userId),
      env.DB.prepare("DELETE FROM note_replies WHERE q_id = ? AND note_user_id = ?").bind(qId, userId),
    ]);
    if (existingImages.length > 0) {
      await deleteNoteImagesByIds(env, existingImages.map((img) => img.id), request.url);
    }
    await bumpCommunityVersion(env.DB, noteChange(qId, userId), now);
    await syncDeletionToUserProgress(env.DB, userId, qId, "note", now);
    if (wasCounted) {
      adjustLeaderboardNotesInCache(userId, -1, null, now);
    }
  }

  return jsonResponse({ ok: true, deleted: Boolean(existingNote) });
}

async function collectDescendantReplyIds(db, qId, noteUserId, rootReplyId) {
  const { results } = await db
    .prepare("SELECT reply_id, parent_reply_id FROM note_replies WHERE q_id = ? AND note_user_id = ?")
    .bind(qId, noteUserId)
    .all();
  const childrenMap = new Map();
  for (const r of results || []) {
    const pid = r.parent_reply_id || "";
    if (!childrenMap.has(pid)) childrenMap.set(pid, []);
    childrenMap.get(pid).push(r.reply_id);
  }
  const toDelete = [];
  const stack = [rootReplyId];
  const seen = new Set();
  while (stack.length > 0) {
    const cur = stack.pop();
    if (!cur || seen.has(cur)) continue;
    seen.add(cur);
    toDelete.push(cur);
    const kids = childrenMap.get(cur) || [];
    for (const k of kids) stack.push(k);
  }
  return toDelete;
}

async function handleCreateNoteReply(request, env, qId, noteUserId) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const author = String(body.author || "").trim();
  const emoji = String(body.emoji || "💬").trim();
  const category = String(body.category || "").trim();
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const parentReplyId = typeof body.parentReplyId === "string" && body.parentReplyId.trim()
    ? body.parentReplyId.trim()
    : null;
  const requestedReplyId = typeof body.replyId === "string" ? body.replyId.trim() : "";
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  if (!noteUserId) return errorResponse("Missing noteUserId", 400);
  if (!text) return errorResponse("Reply text is required", 400);
  if (text.length > 4000) return errorResponse("Reply is too long (max 4000 chars)", 400);
  if (requestedReplyId && (requestedReplyId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(requestedReplyId))) {
    return errorResponse("Invalid replyId", 400);
  }

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret, {
    name: author,
    emoji,
    category,
  });
  if (!auth.ok) {
    if (auth.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: auth.error }, 409);
    }
    return authFailureResponse(auth);
  }

  const targetNote = await env.DB
    .prepare(
      `SELECT q_id, author, emoji FROM community_notes
       WHERE q_id = ? AND user_id = ? AND (TRIM(text) != '' OR (images_json IS NOT NULL AND images_json != '' AND images_json != '[]'))`
    )
    .bind(qId, noteUserId)
    .first();
  if (!targetNote) {
    return errorResponse("Parent note not found", 404);
  }

  let replyToAuthor = `${targetNote.emoji || "💬"} ${targetNote.author || "אנונימי"}`.trim();
  if (parentReplyId) {
    const parentReply = await env.DB
      .prepare("SELECT reply_id, author, emoji FROM note_replies WHERE reply_id = ? AND q_id = ? AND note_user_id = ?")
      .bind(parentReplyId, qId, noteUserId)
      .first();
    if (!parentReply) {
      return errorResponse("Parent reply not found", 404);
    }
    replyToAuthor = `${parentReply.emoji || "💬"} ${parentReply.author || "אנונימי"}`.trim();
  }

  const now = Date.now();
  const replyId = requestedReplyId || `r_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const finalAuthor = author || "אנונימי";

  await env.DB
    .prepare(
      `INSERT INTO note_replies
         (reply_id, q_id, note_user_id, parent_reply_id, reply_to_author, user_id, author, emoji, category, text, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(replyId, qId, noteUserId, parentReplyId, replyToAuthor, userId, finalAuthor, emoji, category, text, now, now)
    .run();
  await bumpCommunityVersion(env.DB, noteChange(qId, noteUserId), now);
  await createHelpNotificationsForExplanation(env.DB, {
    qId,
    eventType: "reply",
    actorUserId: userId,
    actorName: finalAuthor,
    actorEmoji: emoji,
    now,
    isEdit: false,
  }).catch(() => {});

  return jsonResponse({
    ok: true,
    reply: {
      replyId,
      parentReplyId,
      replyToAuthor,
      userId,
      author: finalAuthor,
      emoji,
      category,
      text,
      createdAt: now,
      updatedAt: now,
    },
  });
}

async function handlePutNoteReply(request, env, replyId) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const author = String(body.author || "").trim();
  const emoji = String(body.emoji || "💬").trim();
  const category = String(body.category || "").trim();
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) return authFailureResponse(auth);

  const existing = await env.DB
    .prepare("SELECT reply_id, q_id, note_user_id, parent_reply_id, reply_to_author, user_id, created_at FROM note_replies WHERE reply_id = ?")
    .bind(replyId)
    .first();
  if (!existing) return errorResponse("Reply not found", 404);
  if (existing.user_id !== userId) return errorResponse("Forbidden: not your reply", 403);
  if (!text) return errorResponse("Reply text cannot be empty", 400);
  if (text.length > 4000) return errorResponse("Reply is too long (max 4000 chars)", 400);

  const now = Date.now();
  const finalAuthor = author || "אנונימי";
  await env.DB
    .prepare(
      `UPDATE note_replies
       SET author = ?, emoji = ?, category = ?, text = ?, updated_at = ?
       WHERE reply_id = ?`
    )
    .bind(finalAuthor, emoji, category, text, now, replyId)
    .run();
  await bumpCommunityVersion(env.DB, noteChange(existing.q_id, existing.note_user_id), now);

  return jsonResponse({
    ok: true,
    reply: {
      replyId: existing.reply_id,
      parentReplyId: existing.parent_reply_id || null,
      replyToAuthor: existing.reply_to_author || "",
      userId,
      author: finalAuthor,
      emoji,
      category,
      text,
      createdAt: Number(existing.created_at) || now,
      updatedAt: now,
    },
  });
}

async function handleDeleteNoteReply(request, env, replyId) {
  const body = await readJsonBody(request);
  if (body === null) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(body.clientSecret || request.headers.get("X-Client-Secret") || "");

  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) return authFailureResponse(auth);

  const existing = await env.DB
    .prepare("SELECT reply_id, q_id, note_user_id, user_id FROM note_replies WHERE reply_id = ?")
    .bind(replyId)
    .first();
  if (!existing) return jsonResponse({ ok: true, deletedIds: [] });
  if (existing.user_id !== userId) return errorResponse("Forbidden: not your reply", 403);

  const idsToDelete = await collectDescendantReplyIds(env.DB, existing.q_id, existing.note_user_id, replyId);
  const stmts = idsToDelete.map((id) => env.DB.prepare("DELETE FROM note_replies WHERE reply_id = ?").bind(id));
  for (let idx = 0; idx < stmts.length; idx += 50) {
    await env.DB.batch(stmts.slice(idx, idx + 50));
  }
  await bumpCommunityVersion(env.DB, noteChange(existing.q_id, existing.note_user_id));
  return jsonResponse({ ok: true, deletedIds: idsToDelete });
}

async function handlePutProblemFlag(request, env, qId, problemUserId) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const author = String(body.author || "").trim();
  const emoji = String(body.emoji || "⚠️").trim();
  const category = String(body.category || "").trim();
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  if (!problemUserId) return errorResponse("Missing problemUserId", 400);
  if (userId && userId === problemUserId) {
    return errorResponse("Cannot flag your own problem report", 400);
  }

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret, {
    name: author,
    emoji,
    category,
  });
  if (!auth.ok) {
    if (auth.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: auth.error }, 409);
    }
    return authFailureResponse(auth);
  }

  const targetProb = await env.DB
    .prepare("SELECT q_id FROM community_problems WHERE q_id = ? AND user_id = ?")
    .bind(qId, problemUserId)
    .first();
  if (!targetProb) {
    return errorResponse("Problem report not found", 404);
  }

  const createdAt = Date.now();
  await env.DB
    .prepare(
      `INSERT INTO problem_flags (q_id, problem_user_id, flagger_user_id, author, emoji, category, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(q_id, problem_user_id, flagger_user_id) DO UPDATE SET
         author = excluded.author,
         emoji = excluded.emoji,
         category = excluded.category,
         created_at = excluded.created_at`
    )
    .bind(qId, problemUserId, userId, author || "אנונימי", emoji, category, createdAt)
    .run();
  await bumpCommunityVersion(env.DB, problemChange(qId, problemUserId), createdAt);

  return jsonResponse({
    ok: true,
    flag: { author: author || "אנונימי", emoji, category, createdAt },
  });
}

async function handleDeleteProblemFlag(request, env, qId, problemUserId) {
  const body = await readJsonBody(request);
  if (body === null) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(body.clientSecret || request.headers.get("X-Client-Secret") || "");

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) return authFailureResponse(auth);

  const now = Date.now();
  const delRes = await env.DB
    .prepare("DELETE FROM problem_flags WHERE q_id = ? AND problem_user_id = ? AND flagger_user_id = ?")
    .bind(qId, problemUserId, userId)
    .run();
  const deleted = (delRes?.meta?.changes ?? 0) > 0;
  if (deleted) {
    await bumpCommunityVersion(env.DB, problemChange(qId, problemUserId), now);
  }

  return jsonResponse({ ok: true, deleted });
}

async function handlePutProblem(request, env, qId) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const type = String(body.type || "").trim();
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const author = String(body.author || "").trim();
  const emoji = String(body.emoji || "⚠️").trim();
  const category = String(body.category || "").trim();
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  if (!VALID_PROBLEM_TYPES.has(type)) {
    return errorResponse("Invalid problem type", 400);
  }
  if (type !== "out_of_material" && !text) {
    return errorResponse("Problem detail is required for this type", 400);
  }
  if (text.length > 4000) {
    return errorResponse("Problem description is too long", 400);
  }

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret, {
    name: author,
    emoji,
    category,
  });
  if (!auth.ok) {
    if (auth.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: auth.error }, 409);
    }
    return authFailureResponse(auth);
  }

  const updatedAt = Date.now();
  await env.DB
    .prepare(
      `INSERT INTO community_problems (q_id, user_id, type, text, author, emoji, category, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(q_id, user_id) DO UPDATE SET
         type = excluded.type,
         text = excluded.text,
         author = excluded.author,
         emoji = excluded.emoji,
         category = excluded.category,
         updated_at = excluded.updated_at`
    )
    .bind(qId, userId, type, text, author || "אנונימי", emoji, category, updatedAt)
    .run();
  await bumpCommunityVersion(env.DB, problemChange(qId, userId), updatedAt);

  return jsonResponse({
    ok: true,
    problem: { type, text, author: author || "אנונימי", emoji, category, updatedAt },
  });
}

async function handleDeleteProblem(request, env, qId) {
  const body = await readJsonBody(request);
  if (body === null) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(body.clientSecret || request.headers.get("X-Client-Secret") || "");

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) return authFailureResponse(auth);

  const existing = await env.DB
    .prepare("SELECT user_id FROM community_problems WHERE q_id = ? AND user_id = ?")
    .bind(qId, userId)
    .first();

  if (existing) {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM community_problems WHERE q_id = ? AND user_id = ?").bind(qId, userId),
      env.DB.prepare("DELETE FROM problem_flags WHERE q_id = ? AND problem_user_id = ?").bind(qId, userId),
    ]);
    await bumpCommunityVersion(env.DB, problemChange(qId, userId), now);
    await syncDeletionToUserProgress(env.DB, userId, qId, "problem", now);
  }

  return jsonResponse({ ok: true, deleted: Boolean(existing) });
}

async function checkSyncRateLimit(db, ipHash, now) {
  const rateRow = await db
    .prepare("SELECT attempts, locked_until FROM sync_rate_limit WHERE ip_hash = ?")
    .bind(ipHash)
    .first();
  if (rateRow && Number(rateRow.locked_until) > now) {
    const retryAfterSec = Math.ceil((Number(rateRow.locked_until) - now) / 1000);
    return { locked: true, retryAfterSec, rateRow };
  }
  return { locked: false, rateRow };
}

async function recordSyncRateFailure(db, ipHash, rateRow, now) {
  const prevAttempts = rateRow && Number(rateRow.locked_until) === 0 ? Number(rateRow.attempts) : 0;
  const nextAttempts = prevAttempts + 1;
  const lockedUntil = nextAttempts >= SYNC_RATE_LIMIT_MAX_ATTEMPTS ? now + SYNC_RATE_LIMIT_LOCK_MS : 0;
  await db
    .prepare(
      `INSERT INTO sync_rate_limit (ip_hash, attempts, locked_until)
       VALUES (?, ?, ?)
       ON CONFLICT(ip_hash) DO UPDATE SET
         attempts = excluded.attempts,
         locked_until = excluded.locked_until`
    )
    .bind(ipHash, lockedUntil > 0 ? 0 : nextAttempts, lockedUntil)
    .run();
  if (lockedUntil > 0) {
    return { locked: true, retryAfterSec: Math.ceil(SYNC_RATE_LIMIT_LOCK_MS / 1000) };
  }
  return { locked: false };
}

async function clearSyncRateLimit(db, ipHash) {
  await db.prepare("DELETE FROM sync_rate_limit WHERE ip_hash = ?").bind(ipHash).run();
}

async function handleGetProgress(request, env) {
  const userId = String(request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(request.headers.get("X-Client-Secret") || "");

  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) {
    if (auth.status === 404) {
      return jsonResponse({ ok: true, progress: null, updatedAt: 0, version: 1 });
    }
    return authFailureResponse(auth);
  }

  const row = await env.DB
    .prepare("SELECT progress_json, updated_at, version FROM user_progress WHERE user_id = ?")
    .bind(userId)
    .first();

  if (!row) {
    return jsonResponse({ ok: true, progress: null, updatedAt: 0, version: 1 });
  }

  const parsed = parseJsonSafe(row.progress_json, {});
  return jsonResponse({
    ok: true,
    progress: parsed,
    updatedAt: Number(row.updated_at) || 0,
    version: Number(row.version) || 1,
  });
}

async function handlePutProgress(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(body.clientSecret || request.headers.get("X-Client-Secret") || "");
  const incomingProgress = body.progress;
  const replace = Boolean(body.replace);

  if (!incomingProgress || typeof incomingProgress !== "object" || Array.isArray(incomingProgress)) {
    return errorResponse("Missing or invalid progress object", 400);
  }

  const identInfo = body.identity || incomingProgress.identity || null;
  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret, identInfo);
  if (!auth.ok) {
    if (auth.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: auth.error }, 409);
    }
    return authFailureResponse(auth);
  }

  // Computed first and attached to whatever the save returns, so points are
  // recorded even when the progress itself did not change.
  let extra = null;
  if (body.sync && typeof body.sync === "object") {
    extra = await buildProgressSync(env, userId, auth.identity, body.sync).catch(() => null);
  }
  return persistProgress(env.DB, userId, auth.identity, incomingProgress, replace, extra);
}

// What a separate poll and points report would have returned.
async function buildProgressSync(env, userId, identity, sync) {
  let points = null;
  if (sync.points && typeof sync.points === "object" && identity) {
    // A points failure must never fail the progress save.
    points = await saveCatPoints(env.DB, userId, sync.points).catch(() => ({ ok: false }));
  }
  let cat = null;
  if (sync.cat && typeof sync.cat === "object" && identity) {
    // Nor must a shop state failure.
    cat = await saveCatState(env.DB, userId, sync.cat).catch(() => ({ ok: false }));
  }
  let payload = null;
  if (!sync.light) {
    const now = Date.now();
    payload = await buildSyncPayload(
      env,
      await getCachedSyncMetaState(env.DB, now),
      {
        communityVersion: parseClientVersion(sync.communityVersion),
        announcementId: typeof sync.announcementId === "string" ? sync.announcementId.trim() : null,
        slimCustom: sync.cq === 1,
        delta: sync.delta === 1,
      },
      now
    ).catch(() => null);
    if (payload && identity) payload.identity = formatPollIdentity(identity);
  }
  return { ...(payload || {}), ...(points ? { points } : {}), ...(cat ? { cat } : {}) };
}

async function persistProgress(db, userId, identity, incomingProgress, replace, extra = null) {
  const sync = extra ? { sync: extra } : {};
  for (let attempt = 0; attempt < 4; attempt++) {
    const existingRow = await db
      .prepare("SELECT progress_json, version, updated_at FROM user_progress WHERE user_id = ?")
      .bind(userId)
      .first();

    const serverProgress = !replace && existingRow ? parseJsonSafe(existingRow.progress_json, {}) : {};
    const merged = mergeProgressPayloads(serverProgress, incomingProgress);
    if (identity) {
      merged.identity = {
        userId: identity.user_id,
        name: identity.name,
        emoji: identity.emoji,
        category: identity.category,
      };
    }

    const serialized = JSON.stringify(merged);
    if (isProgressTooLarge(serialized)) {
      return errorResponse("Progress payload too large", 413);
    }

    if (existingRow && serialized === existingRow.progress_json) {
      return jsonResponse({
        ok: true,
        progress: merged,
        updatedAt: Number(existingRow.updated_at) || Date.now(),
        version: Number(existingRow.version) || 1,
        unchanged: true,
        ...sync,
      });
    }

    const now = Date.now();
    const nextVersion = (Number(existingRow?.version) || 0) + 1;
    const solvedCount = countSolvedAttempts(merged);
    let result;
    try {
      const write = existingRow
        ? db.prepare(
            "UPDATE user_progress SET progress_json = ?, updated_at = ?, version = ?, solved_count = ? WHERE user_id = ? AND version = ?"
          ).bind(serialized, now, nextVersion, solvedCount, userId, existingRow.version)
        : db.prepare(
            "INSERT INTO user_progress (user_id, progress_json, updated_at, version, solved_count) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id) DO NOTHING"
          ).bind(userId, serialized, now, nextVersion, solvedCount);
      result = await write.run();
    } catch (err) {
      if (!/(no such column|has no column named).*solved_count/i.test(String(err?.message || err))) throw err;
      const legacyWrite = existingRow
        ? db.prepare(
            "UPDATE user_progress SET progress_json = ?, updated_at = ?, version = ? WHERE user_id = ? AND version = ?"
          ).bind(serialized, now, nextVersion, userId, existingRow.version)
        : db.prepare(
            "INSERT INTO user_progress (user_id, progress_json, updated_at, version) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO NOTHING"
          ).bind(userId, serialized, now, nextVersion);
      result = await legacyWrite.run();
    }
    if (result.meta.changes === 0) continue;

    updateLeaderboardCacheForUser(userId, identity, solvedCount, now);

    return jsonResponse({
      ok: true,
      progress: merged,
      updatedAt: now,
      version: nextVersion,
      ...sync,
    });
  }
  return errorResponse("Progress changed during save. Retry the request.", 503);
}

async function handleSyncRegisterCode(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";
  const normalizedCode = normalizeSyncCode(body.syncCode);
  if (!normalizedCode) {
    return errorResponse("Invalid sync code format", 400);
  }

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret, {
    name: body.name,
    emoji: body.emoji,
    category: body.category,
  });
  if (!auth.ok) {
    if (auth.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: auth.error }, 409);
    }
    return authFailureResponse(auth);
  }

  if (!auth.identity) {
    return errorResponse("Identity must exist or provide name/emoji to register sync code", 400);
  }

  const syncCodeHash = await sha256Hex(normalizedCode);

  if (auth.identity.sync_code_hash) {
    if (auth.identity.sync_code_hash === syncCodeHash) {
      return jsonResponse({ ok: true, registered: true });
    }
    return errorResponse("Sync code already registered; use rotate-code", 409, { alreadyRegistered: true });
  }

  const collision = await env.DB
    .prepare("SELECT user_id FROM identities WHERE sync_code_hash = ? AND user_id != ?")
    .bind(syncCodeHash, userId)
    .first();
  if (collision) {
    return errorResponse("Sync code already in use", 409, { codeConflict: true });
  }

  const now = Date.now();
  await env.DB
    .prepare("UPDATE identities SET sync_code_hash = ?, last_seen_at = ? WHERE user_id = ?")
    .bind(syncCodeHash, now, userId)
    .run();

  return jsonResponse({ ok: true, registered: true });
}

async function handleSyncRotateCode(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";
  const normalizedCode = normalizeSyncCode(body.newSyncCode);
  if (!normalizedCode) {
    return errorResponse("Invalid newSyncCode format", 400);
  }

  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) return authFailureResponse(auth);

  const newHash = await sha256Hex(normalizedCode);
  const collision = await env.DB
    .prepare("SELECT user_id FROM identities WHERE sync_code_hash = ? AND user_id != ?")
    .bind(newHash, userId)
    .first();
  if (collision) {
    return errorResponse("Sync code already in use", 409, { codeConflict: true });
  }

  const now = Date.now();
  await env.DB
    .prepare("UPDATE identities SET sync_code_hash = ?, last_seen_at = ? WHERE user_id = ?")
    .bind(newHash, now, userId)
    .run();

  return jsonResponse({ ok: true, rotated: true });
}

async function handleSyncRevokeOtherDevices(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) return authFailureResponse(auth);

  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("UPDATE identities SET client_secret_hash = ?, last_seen_at = ? WHERE user_id = ?").bind(
      auth.secretHash,
      now,
      userId
    ),
    env.DB.prepare("DELETE FROM user_device_secrets WHERE user_id = ?").bind(userId),
  ]);

  return jsonResponse({ ok: true, revoked: true });
}

async function handleSyncPreview(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const ipHash = await sha256Hex(`sync:${getClientIp(request)}`);
  const now = Date.now();
  const limitState = await checkSyncRateLimit(env.DB, ipHash, now);
  if (limitState.locked) {
    return errorResponse(
      `יותר מדי ניסיונות כושלים. נסה שוב בעוד ${limitState.retryAfterSec} שניות.`,
      429,
      { retryAfterSec: limitState.retryAfterSec }
    );
  }

  const normalizedCode = normalizeSyncCode(body.syncCode);
  if (!normalizedCode) {
    const fail = await recordSyncRateFailure(env.DB, ipHash, limitState.rateRow, now);
    if (fail.locked) {
      return errorResponse("יותר מדי ניסיונות שגויים. הגישה ננעלה זמנית ל-10 דקות.", 429, {
        retryAfterSec: fail.retryAfterSec,
      });
    }
    return errorResponse("קוד סנכרון לא תקין", 400);
  }

  const syncCodeHash = await sha256Hex(normalizedCode);
  const target = await env.DB
    .prepare("SELECT user_id, name, emoji, category, blocked, blocked_at, blocked_reason, COALESCE(role, 'user') AS role FROM identities WHERE sync_code_hash = ?")
    .bind(syncCodeHash)
    .first();

  if (!target) {
    const fail = await recordSyncRateFailure(env.DB, ipHash, limitState.rateRow, now);
    if (fail.locked) {
      return errorResponse("יותר מדי ניסיונות שגויים. הגישה ננעלה זמנית ל-10 דקות.", 429, {
        retryAfterSec: fail.retryAfterSec,
      });
    }
    return errorResponse("קוד סנכרון לא נמצא", 404);
  }

  const targetBlock = await getBlockedStatus(env.DB, target.user_id, target);
  if (targetBlock.blocked) {
    return authFailureResponse(buildBlockedErrorResult(targetBlock));
  }

  await clearSyncRateLimit(env.DB, ipHash);

  const progRow = await env.DB
    .prepare("SELECT progress_json, updated_at FROM user_progress WHERE user_id = ?")
    .bind(target.user_id)
    .first();

  const parsed = progRow ? parseJsonSafe(progRow.progress_json, {}) : {};
  const summary = summarizeProgress(parsed);

  return jsonResponse({
    ok: true,
    identity: {
      userId: target.user_id,
      name: target.name,
      emoji: target.emoji,
      category: target.category,
    },
    summary: {
      ...summary,
      updatedAt: Number(progRow?.updated_at) || 0,
    },
  });
}

async function handleSyncLink(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const ipHash = await sha256Hex(`sync:${getClientIp(request)}`);
  const now = Date.now();
  const limitState = await checkSyncRateLimit(env.DB, ipHash, now);
  if (limitState.locked) {
    return errorResponse(
      `יותר מדי ניסיונות כושלים. נסה שוב בעוד ${limitState.retryAfterSec} שניות.`,
      429,
      { retryAfterSec: limitState.retryAfterSec }
    );
  }

  const newClientSecret = typeof body.newClientSecret === "string" ? body.newClientSecret : "";
  if (!newClientSecret || newClientSecret.length < 8 || newClientSecret.length > 256) {
    return errorResponse("Missing or invalid newClientSecret", 400);
  }

  const mode = body.mode === "replace" ? "replace" : "merge";
  const deviceLabel = String(body.deviceLabel || "").trim().slice(0, 64);

  const normalizedCode = normalizeSyncCode(body.syncCode);
  if (!normalizedCode) {
    const fail = await recordSyncRateFailure(env.DB, ipHash, limitState.rateRow, now);
    if (fail.locked) {
      return errorResponse("יותר מדי ניסיונות שגויים. הגישה ננעלה זמנית ל-10 דקות.", 429, {
        retryAfterSec: fail.retryAfterSec,
      });
    }
    return errorResponse("קוד סנכרון לא תקין", 400);
  }

  const syncCodeHash = await sha256Hex(normalizedCode);
  const target = await env.DB
    .prepare("SELECT user_id, name, emoji, category, blocked, blocked_at, blocked_reason, COALESCE(role, 'user') AS role FROM identities WHERE sync_code_hash = ?")
    .bind(syncCodeHash)
    .first();

  if (!target) {
    const fail = await recordSyncRateFailure(env.DB, ipHash, limitState.rateRow, now);
    if (fail.locked) {
      return errorResponse("יותר מדי ניסיונות שגויים. הגישה ננעלה זמנית ל-10 דקות.", 429, {
        retryAfterSec: fail.retryAfterSec,
      });
    }
    return errorResponse("קוד סנכרון לא נמצא", 404);
  }

  const targetBlock = await getBlockedStatus(env.DB, target.user_id, target);
  if (targetBlock.blocked) {
    return authFailureResponse(buildBlockedErrorResult(targetBlock));
  }

  await clearSyncRateLimit(env.DB, ipHash);

  const newSecretHash = await sha256Hex(newClientSecret);
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO user_device_secrets (secret_hash, user_id, device_label, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(secret_hash) DO UPDATE SET
         user_id = excluded.user_id,
         device_label = excluded.device_label,
         last_seen_at = excluded.last_seen_at`
    ).bind(newSecretHash, target.user_id, deviceLabel, now, now),
    env.DB.prepare("UPDATE identities SET last_seen_at = ? WHERE user_id = ?").bind(now, target.user_id),
  ]);

  // Merge or fetch progress
  const existingRow = await env.DB
    .prepare("SELECT progress_json, updated_at, version FROM user_progress WHERE user_id = ?")
    .bind(target.user_id)
    .first();

  const serverProgress = existingRow ? parseJsonSafe(existingRow.progress_json, {}) : {};
  let finalProgress;
  let finalUpdatedAt = Number(existingRow?.updated_at) || now;
  let finalVersion = Number(existingRow?.version) || 1;

  if (mode === "replace") {
    finalProgress = mergeProgressPayloads({}, serverProgress);
    finalProgress.identity = {
      userId: target.user_id,
      name: target.name,
      emoji: target.emoji,
      category: target.category,
    };
  } else {
    const incomingLocal = body.localProgress && typeof body.localProgress === "object" ? body.localProgress : {};
    finalProgress = mergeProgressPayloads(serverProgress, incomingLocal);
    finalProgress.identity = {
      userId: target.user_id,
      name: target.name,
      emoji: target.emoji,
      category: target.category,
    };
    const serialized = JSON.stringify(finalProgress);
    if (isProgressTooLarge(serialized)) {
      return errorResponse("Progress payload too large", 413);
    }
    finalUpdatedAt = now;
    finalVersion = (Number(existingRow?.version) || 0) + 1;
    const finalSolvedCount = countSolvedAttempts(finalProgress);
    try {
      await env.DB
        .prepare(
          `INSERT INTO user_progress (user_id, progress_json, updated_at, version, solved_count)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET
             progress_json = excluded.progress_json,
             updated_at = excluded.updated_at,
             version = excluded.version,
             solved_count = excluded.solved_count`
        )
        .bind(target.user_id, serialized, finalUpdatedAt, finalVersion, finalSolvedCount)
        .run();
    } catch (err) {
      if (!/(no such column|has no column named).*solved_count/i.test(String(err?.message || err))) throw err;
      await env.DB
        .prepare(
          `INSERT INTO user_progress (user_id, progress_json, updated_at, version)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET
             progress_json = excluded.progress_json,
             updated_at = excluded.updated_at,
             version = excluded.version`
        )
        .bind(target.user_id, serialized, finalUpdatedAt, finalVersion)
        .run();
    }
    invalidateLeaderboardCache();
  }

  // Transfer or release temporary guest identity if provided
  let guestReleased = false;
  const guestUserId = String(body.guestUserId || "").trim();
  const guestClientSecret = typeof body.guestClientSecret === "string" ? body.guestClientSecret : "";
  if (guestUserId && guestUserId !== target.user_id && guestClientSecret) {
    const guestAuth = await verifyExistingClientSecret(env.DB, guestUserId, guestClientSecret);
    if (guestAuth.ok) {
      if (mode === "merge") {
        const [guestNotesRes, targetNotesRes, guestProbsRes, targetProbsRes, guestProbFlagsRes, guestRepliesRes] = await Promise.all([
          env.DB.prepare("SELECT q_id, text, images_json, updated_at FROM community_notes WHERE user_id = ?").bind(guestUserId).all(),
          env.DB.prepare("SELECT q_id FROM community_notes WHERE user_id = ?").bind(target.user_id).all(),
          env.DB.prepare("SELECT q_id, type, text, updated_at FROM community_problems WHERE user_id = ?").bind(guestUserId).all(),
          env.DB.prepare("SELECT q_id FROM community_problems WHERE user_id = ?").bind(target.user_id).all(),
          env.DB.prepare("SELECT q_id, problem_user_id, created_at FROM problem_flags WHERE flagger_user_id = ?").bind(guestUserId).all(),
          env.DB.prepare("SELECT reply_id FROM note_replies WHERE user_id = ?").bind(guestUserId).all(),
        ]);

        const targetNoteQIds = new Set((targetNotesRes.results || []).map((r) => r.q_id));
        const targetProbQIds = new Set((targetProbsRes.results || []).map((r) => r.q_id));
        const stmts = [];
        const discardedGuestImageIds = [];

        for (const gn of guestNotesRes.results || []) {
          const guestImgs = parseNoteImagesJson(gn.images_json);
          if (!targetNoteQIds.has(gn.q_id)) {
            stmts.push(
              env.DB
                .prepare(
                  `INSERT INTO community_notes (q_id, user_id, author, emoji, category, text, images_json, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
                )
                .bind(gn.q_id, target.user_id, target.name, target.emoji, target.category, gn.text, gn.images_json || "[]", gn.updated_at),
              env.DB
                .prepare("UPDATE note_replies SET note_user_id = ? WHERE q_id = ? AND note_user_id = ?")
                .bind(target.user_id, gn.q_id, guestUserId)
            );
            if (guestImgs.length > 0) {
              stmts.push(
                env.DB
                  .prepare("UPDATE note_images SET user_id = ? WHERE q_id = ? AND user_id = ?")
                  .bind(target.user_id, gn.q_id, guestUserId)
              );
            }
          } else {
            stmts.push(
              env.DB.prepare("DELETE FROM note_replies WHERE q_id = ? AND note_user_id = ?").bind(gn.q_id, guestUserId)
            );
            for (const img of guestImgs) {
              discardedGuestImageIds.push(img.id);
            }
          }
          stmts.push(
            env.DB.prepare("DELETE FROM community_notes WHERE q_id = ? AND user_id = ?").bind(gn.q_id, guestUserId)
          );
        }
        if (discardedGuestImageIds.length > 0) {
          await deleteNoteImagesByIds(env, discardedGuestImageIds, request.url);
        }

        if ((guestRepliesRes.results || []).length > 0) {
          stmts.push(
            env.DB
              .prepare("UPDATE note_replies SET user_id = ?, author = ?, emoji = ?, category = ? WHERE user_id = ?")
              .bind(target.user_id, target.name, target.emoji, target.category, guestUserId)
          );
        }

        for (const gf of guestProbFlagsRes.results || []) {
          if (gf.problem_user_id !== target.user_id) {
            stmts.push(
              env.DB
                .prepare(
                  `INSERT OR IGNORE INTO problem_flags (q_id, problem_user_id, flagger_user_id, author, emoji, category, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?)`
                )
                .bind(gf.q_id, gf.problem_user_id, target.user_id, target.name, target.emoji, target.category, gf.created_at)
            );
          }
          stmts.push(
            env.DB
              .prepare("DELETE FROM problem_flags WHERE q_id = ? AND problem_user_id = ? AND flagger_user_id = ?")
              .bind(gf.q_id, gf.problem_user_id, guestUserId)
          );
        }

        for (const gp of guestProbsRes.results || []) {
          if (!targetProbQIds.has(gp.q_id)) {
            stmts.push(
              env.DB
                .prepare(
                  `INSERT INTO community_problems (q_id, user_id, type, text, author, emoji, category, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
                )
                .bind(
                  gp.q_id,
                  target.user_id,
                  gp.type,
                  gp.text,
                  target.name,
                  target.emoji,
                  target.category,
                  gp.updated_at
                ),
              env.DB
                .prepare("DELETE FROM problem_flags WHERE q_id = ? AND problem_user_id = ? AND flagger_user_id = ?")
                .bind(gp.q_id, guestUserId, target.user_id),
              env.DB
                .prepare("UPDATE OR IGNORE problem_flags SET problem_user_id = ? WHERE q_id = ? AND problem_user_id = ?")
                .bind(target.user_id, gp.q_id, guestUserId)
            );
          }
          stmts.push(
            env.DB.prepare("DELETE FROM problem_flags WHERE q_id = ? AND problem_user_id = ?").bind(gp.q_id, guestUserId),
            env.DB.prepare("DELETE FROM community_problems WHERE q_id = ? AND user_id = ?").bind(gp.q_id, guestUserId)
          );
        }

        if (stmts.length > 0) {
          const CHUNK_SIZE = 50;
          for (let idx = 0; idx < stmts.length; idx += CHUNK_SIZE) {
            await env.DB.batch(stmts.slice(idx, idx + CHUNK_SIZE));
          }
          await bumpCommunityVersion(env.DB, null, now);
          invalidateLeaderboardCache();
        }

        const helpMerged = await mergeGuestHelpDataIntoTarget(env.DB, guestUserId, target.user_id, now).catch(() => false);
        if (helpMerged) {
          await bumpCommunityVersion(env.DB, null, now);
        }
      }

      const [remNotes, remProbs, remProbFlags, remReplies, remHelpReqs, remHelpFollows, remHelpNotifs] = await Promise.all([
        env.DB.prepare("SELECT COUNT(*) AS cnt FROM community_notes WHERE user_id = ?").bind(guestUserId).first(),
        env.DB.prepare("SELECT COUNT(*) AS cnt FROM community_problems WHERE user_id = ?").bind(guestUserId).first(),
        env.DB
          .prepare("SELECT COUNT(*) AS cnt FROM problem_flags WHERE flagger_user_id = ? OR problem_user_id = ?")
          .bind(guestUserId, guestUserId)
          .first(),
        env.DB
          .prepare("SELECT COUNT(*) AS cnt FROM note_replies WHERE user_id = ? OR note_user_id = ?")
          .bind(guestUserId, guestUserId)
          .first(),
        env.DB.prepare("SELECT COUNT(*) AS cnt FROM help_requests WHERE user_id = ?").bind(guestUserId).first().catch(() => ({ cnt: 0 })),
        env.DB.prepare("SELECT COUNT(*) AS cnt FROM help_follows WHERE user_id = ?").bind(guestUserId).first().catch(() => ({ cnt: 0 })),
        env.DB.prepare("SELECT COUNT(*) AS cnt FROM help_notifications WHERE recipient_user_id = ?").bind(guestUserId).first().catch(() => ({ cnt: 0 })),
      ]);
      const remainingCount =
        (Number(remNotes?.cnt) || 0) +
        (Number(remProbs?.cnt) || 0) +
        (Number(remProbFlags?.cnt) || 0) +
        (Number(remReplies?.cnt) || 0) +
        (Number(remHelpReqs?.cnt) || 0) +
        (Number(remHelpFollows?.cnt) || 0) +
        (Number(remHelpNotifs?.cnt) || 0);
      if (remainingCount === 0) {
        await env.DB.batch([
          env.DB.prepare("DELETE FROM identities WHERE user_id = ?").bind(guestUserId),
          env.DB.prepare("DELETE FROM user_progress WHERE user_id = ?").bind(guestUserId),
          env.DB.prepare("DELETE FROM user_device_secrets WHERE user_id = ?").bind(guestUserId),
          ...catAccountRemovalStatements(env.DB, guestUserId),
        ]);
        invalidateLeaderboardCache();
        invalidateOnlineUsersCache();
        invalidateTakenNamesCache();
        guestReleased = true;
      }
    }
  }

  return jsonResponse({
    ok: true,
    identity: {
      userId: target.user_id,
      name: target.name,
      emoji: target.emoji,
      category: target.category,
      role: normalizeUserRole(target.role),
    },
    progress: finalProgress,
    updatedAt: finalUpdatedAt,
    version: finalVersion,
    guestReleased,
  });
}

async function handleAdminLogin(request, env) {
  if (!env.ADMIN_PASSWORD || !String(env.ADMIN_PASSWORD).trim()) {
    return errorResponse("ADMIN_PASSWORD is not configured on server", 503);
  }

  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const ipHash = await sha256Hex(getClientIp(request));
  const now = Date.now();
  const rateRow = await env.DB
    .prepare("SELECT attempts, locked_until FROM admin_rate_limit WHERE ip_hash = ?")
    .bind(ipHash)
    .first();

  if (rateRow && Number(rateRow.locked_until) > now) {
    const retryAfterSec = Math.ceil((Number(rateRow.locked_until) - now) / 1000);
    return errorResponse(`יותר מדי ניסיונות כושלים. נסה שוב בעוד ${retryAfterSec} שניות.`, 429, {
      retryAfterSec,
    });
  }

  const password = typeof body.password === "string" ? body.password : "";
  const [inputHash, expectedHash] = await Promise.all([
    sha256Bytes(password),
    sha256Bytes(String(env.ADMIN_PASSWORD)),
  ]);

  if (!password || !constantTimeEqual(inputHash, expectedHash)) {
    const prevAttempts = rateRow && Number(rateRow.locked_until) === 0 ? Number(rateRow.attempts) : 0;
    const nextAttempts = prevAttempts + 1;
    const lockedUntil = nextAttempts >= RATE_LIMIT_MAX_ATTEMPTS ? now + RATE_LIMIT_LOCK_MS : 0;
    await env.DB
      .prepare(
        `INSERT INTO admin_rate_limit (ip_hash, attempts, locked_until)
         VALUES (?, ?, ?)
         ON CONFLICT(ip_hash) DO UPDATE SET
           attempts = excluded.attempts,
           locked_until = excluded.locked_until`
      )
      .bind(ipHash, lockedUntil > 0 ? 0 : nextAttempts, lockedUntil)
      .run();

    if (lockedUntil > 0) {
      return errorResponse("יותר מדי ניסיונות שגויים. החשבון ננעל זמנית ל-10 דקות.", 429, {
        retryAfterSec: Math.ceil(RATE_LIMIT_LOCK_MS / 1000),
      });
    }
    return errorResponse("סיסמת מנהל שגויה", 401);
  }

  await env.DB.prepare("DELETE FROM admin_rate_limit WHERE ip_hash = ?").bind(ipHash).run();

  let sessionUserId = "";
  let sessionUserName = "";
  let sessionUserEmoji = "";
  const claimedUserId = String(body.userId || "").trim();
  const claimedSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";
  if (claimedUserId && claimedSecret) {
    const identAuth = await verifyOrBindClientSecret(
      env.DB,
      claimedUserId,
      claimedSecret,
      {
        name: body.name,
        emoji: body.emoji,
        category: body.category,
      },
      { touchPresence: true }
    );
    if (identAuth.ok && identAuth.identity) {
      sessionUserId = identAuth.identity.user_id || claimedUserId;
      sessionUserName = identAuth.identity.name || String(body.name || "").trim();
      sessionUserEmoji = identAuth.identity.emoji || String(body.emoji || "").trim();
    }
  }

  const deviceLabel = String(body.deviceLabel || "").trim().slice(0, 64);
  const rememberDevice = body.rememberDevice ? 1 : 0;
  const sessionId = `adm_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const { token, expiresAt } = await issueAdminToken(env, sessionId);

  await env.DB
    .prepare(
      `INSERT INTO admin_sessions
         (session_id, user_id, user_name, user_emoji, device_label, remember_device, created_at, last_seen_at, expires_at, revoked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .bind(sessionId, sessionUserId, sessionUserName, sessionUserEmoji, deviceLabel, rememberDevice, now, now, expiresAt)
    .run();

  return jsonResponse({ ok: true, token, expiresAt, sessionId });
}

async function handleAdminVerify(request, env, auth) {
  let sessionId = auth.sessionId || null;
  let upgradedToken = null;
  let expiresAt = auth.expiresAt;

  if (!sessionId) {
    const userId = String(request.headers.get("X-User-Id") || "").trim();
    const clientSecret = String(request.headers.get("X-Client-Secret") || "");
    if (userId && clientSecret) {
      const identAuth = await verifyExistingClientSecret(env.DB, userId, clientSecret, { touchPresence: true });
      if (identAuth.ok && identAuth.identity) {
        const now = Date.now();
        sessionId = `adm_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const issued = await issueAdminToken(env, sessionId);
        upgradedToken = issued.token;
        expiresAt = issued.expiresAt;
        await env.DB
          .prepare(
            `INSERT INTO admin_sessions
               (session_id, user_id, user_name, user_emoji, device_label, remember_device, created_at, last_seen_at, expires_at, revoked_at)
             VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, 0)`
          )
          .bind(
            sessionId,
            identAuth.identity.user_id,
            identAuth.identity.name || "",
            identAuth.identity.emoji || "",
            "",
            now,
            now,
            expiresAt
          )
          .run();
      }
    }
  }

  return jsonResponse({
    ok: true,
    admin: true,
    expiresAt,
    sessionId,
    ...(upgradedToken ? { upgradedToken } : {}),
  });
}

async function handleAdminLogout(env, auth) {
  if (auth.sessionId) {
    const now = Date.now();
    await env.DB
      .prepare("UPDATE admin_sessions SET revoked_at = ? WHERE session_id = ? AND revoked_at = 0")
      .bind(now, auth.sessionId)
      .run();
  }
  return jsonResponse({ ok: true, revoked: Boolean(auth.sessionId) });
}

async function handleAdminRevokeSession(env, sessionId) {
  const now = Date.now();
  const res = await env.DB
    .prepare("UPDATE admin_sessions SET revoked_at = ? WHERE session_id = ? AND revoked_at = 0")
    .bind(now, sessionId)
    .run();
  const revoked = (res?.meta?.changes ?? 0) > 0;
  return jsonResponse({ ok: true, sessionId, revoked });
}

// null = the user's device has not reported yet.
function adminCatPointsFields(r) {
  if (r.catPoints === null || r.catPoints === undefined) return { catPoints: null };
  const pending = Number(r.catPending) || 0;
  const points = Math.max(0, Number(r.catPoints) + pending);
  return {
    catPoints: points,
    catLifetime: Math.max(points, Number(r.catLifetime) + pending),
    catPointsPending: pending !== 0,
    catPointsAt: Number(r.catPointsAt) || 0,
  };
}

async function handleAdminUsers(env, currentAdminSessionId = null) {
  const now = Date.now();
  const [{ results }, customIdentities, blockedOrphansRes, adminSessionsRes] = await Promise.all([
    env.DB
      .prepare(
        `SELECT
           i.user_id AS userId,
           i.name,
           i.emoji,
           i.category,
           i.first_seen_at AS firstSeenAt,
           i.last_seen_at AS lastSeenAt,
           COALESCE(i.blocked, 0) AS blocked,
           COALESCE(i.blocked_at, 0) AS blockedAt,
           COALESCE(i.blocked_reason, '') AS blockedReason,
           COALESCE(i.admin_renamed_at, 0) AS adminRenamedAt,
           COALESCE(i.role, 'user') AS role,
           CASE WHEN i.sync_code_hash IS NOT NULL AND i.sync_code_hash != '' THEN 1 ELSE 0 END AS hasSyncCode,
           up.progress_json AS progressJson,
           COALESCE(n.cnt, 0) AS notesCount,
           COALESCE(p.cnt, 0) AS problemsCount,
           cp.points AS catPoints,
           cp.lifetime AS catLifetime,
           cp.adjust_total - cp.applied_total AS catPending,
           cp.updated_at AS catPointsAt
         FROM identities i
         LEFT JOIN cat_points cp
           ON i.user_id = cp.user_id
         LEFT JOIN user_progress up
           ON i.user_id = up.user_id
         LEFT JOIN (SELECT user_id, COUNT(*) AS cnt FROM community_notes WHERE TRIM(text) != '' OR (images_json IS NOT NULL AND images_json != '' AND images_json != '[]') GROUP BY user_id) n
           ON i.user_id = n.user_id
         LEFT JOIN (SELECT user_id, COUNT(*) AS cnt FROM community_problems GROUP BY user_id) p
           ON i.user_id = p.user_id
         ORDER BY i.last_seen_at DESC`
      )
      .all(),
    getCustomIdentitiesList(env.DB),
    env.DB
      .prepare(
        `SELECT b.user_id AS userId, b.name, b.reason, b.blocked_at AS blockedAt
         FROM blocked_users b
         LEFT JOIN identities i ON b.user_id = i.user_id
         WHERE i.user_id IS NULL
         ORDER BY b.blocked_at DESC`
      )
      .all()
      .catch(() => ({ results: [] })),
    env.DB
      .prepare(
        `SELECT
           s.session_id AS sessionId,
           s.user_id AS userId,
           COALESCE(NULLIF(i.name, ''), s.user_name, '') AS name,
           COALESCE(NULLIF(i.emoji, ''), s.user_emoji, '🛡️') AS emoji,
           COALESCE(i.category, '') AS category,
           s.device_label AS deviceLabel,
           COALESCE(s.remember_device, 0) AS rememberDevice,
           s.created_at AS createdAt,
           s.last_seen_at AS lastSeenAt,
           s.expires_at AS expiresAt,
           COALESCE(i.blocked, 0) AS blocked
         FROM admin_sessions s
         LEFT JOIN identities i ON s.user_id = i.user_id
         WHERE s.revoked_at = 0 AND s.expires_at > ?
         ORDER BY s.last_seen_at DESC`
      )
      .bind(now)
      .all()
      .catch(() => ({ results: [] })),
  ]);

  const adminSessions = (adminSessionsRes?.results || []).map((s) => {
    const lastSeenAt = Number(s.lastSeenAt) || 0;
    return {
      sessionId: s.sessionId,
      userId: s.userId || "",
      name: s.name || "",
      emoji: s.emoji || "🛡️",
      category: s.category || "",
      deviceLabel: s.deviceLabel || "",
      rememberDevice: Boolean(s.rememberDevice),
      createdAt: Number(s.createdAt) || 0,
      lastSeenAt,
      expiresAt: Number(s.expiresAt) || 0,
      blocked: Boolean(s.blocked),
      isOnline: now - lastSeenAt <= ONLINE_WINDOW_MS,
      isCurrent: Boolean(currentAdminSessionId && s.sessionId === currentAdminSessionId),
    };
  });

  const adminUserSessionMap = new Map();
  for (const s of adminSessions) {
    if (!s.userId) continue;
    const prev = adminUserSessionMap.get(s.userId) || { connected: false, online: false, sessionCount: 0 };
    adminUserSessionMap.set(s.userId, {
      connected: true,
      online: prev.online || s.isOnline,
      sessionCount: prev.sessionCount + 1,
    });
  }

  const users = (results || []).map((r) => {
    const parsed = r.progressJson ? parseJsonSafe(r.progressJson, null) : null;
    const solvedCount = parsed?.attempts && typeof parsed.attempts === "object"
      ? Object.keys(parsed.attempts).length
      : 0;
    const admInfo = adminUserSessionMap.get(r.userId);
    const blocked = Boolean(r.blocked);
    const lastSeenAt = Number(r.lastSeenAt) || 0;
    return {
      userId: r.userId,
      name: r.name,
      emoji: r.emoji,
      category: r.category,
      firstSeenAt: r.firstSeenAt,
      lastSeenAt,
      isOnline: !blocked && now - lastSeenAt <= ONLINE_WINDOW_MS,
      blocked,
      blockedAt: Number(r.blockedAt) || 0,
      blockedReason: r.blockedReason || "",
      adminRenamedAt: Number(r.adminRenamedAt) || 0,
      role: normalizeUserRole(r.role),
      adminConnected: Boolean(admInfo?.connected),
      adminOnline: Boolean(admInfo?.online),
      notesCount: Number(r.notesCount) || 0,
      problemsCount: Number(r.problemsCount) || 0,
      hasSyncCode: Boolean(r.hasSyncCode),
      solvedCount,
      ...adminCatPointsFields(r),
    };
  });

  for (const b of blockedOrphansRes?.results || []) {
    users.push({
      userId: b.userId,
      name: b.name || b.userId,
      emoji: "🚫",
      category: "חסום",
      firstSeenAt: 0,
      lastSeenAt: Number(b.blockedAt) || 0,
      isOnline: false,
      blocked: true,
      blockedAt: Number(b.blockedAt) || 0,
      blockedReason: b.reason || "",
      adminRenamedAt: 0,
      role: "user",
      adminConnected: false,
      adminOnline: false,
      notesCount: 0,
      problemsCount: 0,
      hasSyncCode: false,
      solvedCount: 0,
      orphanBlocked: true,
    });
  }

  return jsonResponse({
    ok: true,
    users,
    customIdentities,
    adminSessions,
    currentAdminSessionId: currentAdminSessionId || null,
    serverTime: now,
  });
}

async function handleAdminSetUserRole(request, env, userId) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const role = String(body.role || "").trim();
  if (!VALID_USER_ROLES.has(role)) {
    return errorResponse("תפקיד לא תקין (user או supervisor)", 400);
  }

  const existing = await env.DB
    .prepare("SELECT user_id, name, blocked FROM identities WHERE user_id = ?")
    .bind(userId)
    .first();
  if (!existing) {
    return errorResponse("המשתמש לא נמצא", 404);
  }

  if (role === "supervisor") {
    const blockInfo = await getBlockedStatus(env.DB, userId, existing);
    if (blockInfo.blocked) {
      return errorResponse("לא ניתן למנות משתמש חסום כמפקח", 400);
    }
  }

  await env.DB
    .prepare("UPDATE identities SET role = ? WHERE user_id = ?")
    .bind(role, userId)
    .run();

  return jsonResponse({ ok: true, userId, role });
}

async function handleAdminRenameUser(request, env, userId) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const newName = String(body.name || "").trim();
  const hasEmoji = body.emoji !== undefined;
  const hasCategory = body.category !== undefined;

  if (!newName || newName.length > 64) {
    return errorResponse("יש להזין שם תקין (עד 64 תווים)", 400);
  }

  const existing = await env.DB
    .prepare("SELECT user_id, name, emoji, category FROM identities WHERE user_id = ?")
    .bind(userId)
    .first();
  if (!existing) {
    return errorResponse("המשתמש לא נמצא", 404);
  }

  const conflict = await env.DB
    .prepare("SELECT user_id FROM identities WHERE name = ? AND user_id != ?")
    .bind(newName, userId)
    .first();
  if (conflict) {
    return errorResponse(`הכינוי "${newName}" כבר תפוס על ידי משתמש אחר`, 409, { conflict: true });
  }

  const newEmoji = hasEmoji ? String(body.emoji || "").trim() || existing.emoji : existing.emoji;
  const newCategory = hasCategory ? String(body.category || "").trim() : existing.category || "";
  if (newEmoji.length > 16 || newCategory.length > 48) {
    return errorResponse("אורך אימוג׳י או קטגוריה חורג מהמותר", 400);
  }

  const now = Date.now();
  const batchRes = await env.DB.batch([
    env.DB
      .prepare(
        `UPDATE identities
         SET name = ?, emoji = ?, category = ?, admin_renamed_at = ?
         WHERE user_id = ?`
      )
      .bind(newName, newEmoji, newCategory, now, userId),
    env.DB
      .prepare("UPDATE community_notes SET author = ?, emoji = ?, category = ? WHERE user_id = ?")
      .bind(newName, newEmoji, newCategory, userId),
    env.DB
      .prepare("UPDATE note_replies SET author = ?, emoji = ?, category = ? WHERE user_id = ?")
      .bind(newName, newEmoji, newCategory, userId),
    env.DB
      .prepare("UPDATE community_problems SET author = ?, emoji = ?, category = ? WHERE user_id = ?")
      .bind(newName, newEmoji, newCategory, userId),
    env.DB
      .prepare("UPDATE problem_flags SET author = ?, emoji = ?, category = ? WHERE flagger_user_id = ?")
      .bind(newName, newEmoji, newCategory, userId),
    env.DB
      .prepare("UPDATE user_feedback SET author = ?, emoji = ?, category = ? WHERE user_id = ?")
      .bind(newName, newEmoji, newCategory, userId),
    env.DB
      .prepare("UPDATE admin_sessions SET user_name = ?, user_emoji = ? WHERE user_id = ?")
      .bind(newName, newEmoji, userId),
  ]);

  const communityChanges =
    (batchRes[1]?.meta?.changes ?? 0) +
    (batchRes[2]?.meta?.changes ?? 0) +
    (batchRes[3]?.meta?.changes ?? 0) +
    (batchRes[4]?.meta?.changes ?? 0);

  if (communityChanges > 0) {
    await bumpCommunityVersion(env.DB, null, now);
  }

  const progRow = await env.DB
    .prepare("SELECT progress_json, version FROM user_progress WHERE user_id = ?")
    .bind(userId)
    .first();
  if (progRow) {
    const parsed = parseJsonSafe(progRow.progress_json, null);
    if (parsed && typeof parsed === "object") {
      parsed.identity = {
        userId,
        name: newName,
        emoji: newEmoji,
        category: newCategory,
      };
      const serialized = JSON.stringify(parsed);
      if (!isProgressTooLarge(serialized)) {
        const nextVersion = (Number(progRow.version) || 1) + 1;
        await env.DB
          .prepare("UPDATE user_progress SET progress_json = ?, updated_at = ?, version = ? WHERE user_id = ?")
          .bind(serialized, now, nextVersion, userId)
          .run();
      }
    }
  }

  invalidateLeaderboardCache();
  invalidateOnlineUsersCache();
  invalidateTakenNamesCache();

  return jsonResponse({
    ok: true,
    user: {
      userId,
      name: newName,
      emoji: newEmoji,
      category: newCategory,
      adminRenamedAt: now,
    },
  });
}

async function handleAdminBlockUser(request, env, userId) {
  const body = await readJsonBody(request);
  if (body === null) return errorResponse("Invalid JSON", 400);

  const reason = String(body.reason || "").trim().slice(0, 200);
  const purgeContent = Boolean(body.purgeContent);
  const now = Date.now();

  const existing = await env.DB
    .prepare("SELECT user_id, name FROM identities WHERE user_id = ?")
    .bind(userId)
    .first();

  const stmts = [
    env.DB
      .prepare(
        `INSERT INTO blocked_users (user_id, name, reason, blocked_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           name = excluded.name,
           reason = excluded.reason,
           blocked_at = excluded.blocked_at`
      )
      .bind(userId, existing?.name || "", reason, now),
  ];

  if (existing) {
    stmts.push(
      env.DB
        .prepare("UPDATE identities SET blocked = 1, blocked_at = ?, blocked_reason = ?, role = 'user' WHERE user_id = ?")
        .bind(now, reason, userId),
      env.DB
        .prepare("UPDATE admin_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at = 0")
        .bind(now, userId)
    );
  }

  if (purgeContent) {
    const userImgsRes = await env.DB
      .prepare("SELECT image_id, r2_key FROM note_images WHERE user_id = ?")
      .bind(userId)
      .all()
      .catch(() => ({ results: [] }));
    const userImgRows = userImgsRes.results || [];
    if (userImgRows.length > 0) {
      await deleteR2KeysSafe(env, userImgRows.map((r) => r.r2_key));
      await purgeNoteImageCache(request.url, userImgRows.map((r) => r.image_id));
      deleteCachedNoteImageMeta(userImgRows.map((r) => r.image_id));
      invalidateR2QuotaCache();
    }
    stmts.push(
      env.DB.prepare("DELETE FROM note_images WHERE user_id = ?").bind(userId),
      env.DB.prepare("DELETE FROM note_replies WHERE user_id = ? OR note_user_id = ?").bind(userId, userId),
      env.DB.prepare("DELETE FROM community_notes WHERE user_id = ?").bind(userId),
      env.DB.prepare("DELETE FROM problem_flags WHERE flagger_user_id = ? OR problem_user_id = ?").bind(userId, userId),
      env.DB.prepare("DELETE FROM community_problems WHERE user_id = ?").bind(userId),
      env.DB.prepare("DELETE FROM user_feedback WHERE user_id = ?").bind(userId),
      env.DB.prepare("DELETE FROM help_follows WHERE user_id = ? OR request_id IN (SELECT request_id FROM help_requests WHERE user_id = ?)").bind(userId, userId),
      env.DB.prepare("DELETE FROM help_requests WHERE user_id = ?").bind(userId),
      env.DB.prepare("DELETE FROM help_notifications WHERE recipient_user_id = ?").bind(userId)
    );
  }

  const res = await env.DB.batch(stmts);
  if (purgeContent) {
    await env.DB.batch(catAccountRemovalStatements(env.DB, userId));
    const contentChanged = res.slice(existing ? 3 : 1).some((r) => (r?.meta?.changes ?? 0) > 0);
    if (contentChanged) {
      await bumpCommunityVersion(env.DB, null, now);
    }
  }
  invalidateLeaderboardCache();
  invalidateBlockedUsersCache();
  invalidateOnlineUsersCache();
  invalidateTakenNamesCache();

  return jsonResponse({
    ok: true,
    userId,
    blocked: true,
    blockedAt: now,
    blockedReason: reason,
    purgedContent: purgeContent,
  });
}

async function handleAdminUnblockUser(env, userId) {
  await env.DB.batch([
    env.DB
      .prepare("UPDATE identities SET blocked = 0, blocked_at = 0, blocked_reason = '' WHERE user_id = ?")
      .bind(userId),
    env.DB.prepare("DELETE FROM blocked_users WHERE user_id = ?").bind(userId),
  ]);
  invalidateLeaderboardCache();
  invalidateBlockedUsersCache();
  invalidateOnlineUsersCache();
  invalidateTakenNamesCache();
  return jsonResponse({ ok: true, userId, blocked: false });
}

async function handleAdminAddPoolName(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const name = String(body.name || "").trim();
  const emoji = String(body.emoji || "✨").trim();
  const category = String(body.category || "מותאם אישית").trim();

  if (!name || name.length > 48) {
    return errorResponse("יש להזין שם תקין למאגר (עד 48 תווים)", 400);
  }
  if (!emoji || emoji.length > 16) {
    return errorResponse("אימוג׳י לא תקין", 400);
  }
  if (!category || category.length > 40) {
    return errorResponse("קטגוריה לא תקינה", 400);
  }

  const existing = await env.DB
    .prepare("SELECT name FROM custom_identities WHERE name = ?")
    .bind(name)
    .first();
  if (existing) {
    return errorResponse(`הכינוי "${name}" כבר קיים במאגר המותאם אישית`, 409);
  }

  const now = Date.now();
  await env.DB
    .prepare("INSERT INTO custom_identities (name, emoji, category, created_at) VALUES (?, ?, ?, ?)")
    .bind(name, emoji, category, now)
    .run();
  invalidateCustomIdentitiesCache();

  return jsonResponse({
    ok: true,
    entry: { name, emoji, category, createdAt: now, custom: true },
  });
}

async function handleAdminDeletePoolName(env, name) {
  const delRes = await env.DB.prepare("DELETE FROM custom_identities WHERE name = ?").bind(name).run();
  if ((delRes?.meta?.changes ?? 0) > 0) {
    invalidateCustomIdentitiesCache();
  }
  return jsonResponse({ ok: true, name, deleted: (delRes?.meta?.changes ?? 0) > 0 });
}

const UNUSED_IDENTITIES_WHERE_SQL = `
  COALESCE(role, 'user') = 'user'
  AND COALESCE(blocked, 0) = 0
  AND COALESCE(admin_renamed_at, 0) = 0
  AND user_id NOT IN (SELECT user_id FROM user_progress)
  AND user_id NOT IN (SELECT user_id FROM community_notes)
  AND user_id NOT IN (SELECT user_id FROM note_replies)
  AND user_id NOT IN (SELECT user_id FROM community_problems)
  AND user_id NOT IN (SELECT flagger_user_id FROM problem_flags)
  AND user_id NOT IN (SELECT user_id FROM user_feedback)
  AND user_id NOT IN (SELECT user_id FROM help_requests)
  AND user_id NOT IN (SELECT user_id FROM help_follows)
  AND user_id NOT IN (SELECT user_id FROM admin_sessions WHERE user_id != '')
  AND user_id NOT IN (SELECT user_id FROM user_device_secrets)
  AND user_id NOT IN (SELECT user_id FROM blocked_users)
  AND (
    ((last_seen_at - first_seen_at) < ? AND last_seen_at <= ?)
    OR last_seen_at <= ?
  )
`;

async function handleAdminCleanupUnusedUsers(request, env) {
  const body = await readJsonBody(request);
  if (body === null) return errorResponse("Invalid JSON", 400);

  const dryRun = Boolean(body.dryRun);
  const now = Date.now();
  const phantomCutoff = now - UNUSED_PHANTOM_GRACE_MS;
  const staleCutoff = now - UNUSED_STALE_INACTIVE_MS;

  const { results } = await env.DB
    .prepare(
      `SELECT user_id, name, emoji, first_seen_at, last_seen_at
       FROM identities
       WHERE ${UNUSED_IDENTITIES_WHERE_SQL}
       ORDER BY last_seen_at DESC`
    )
    .bind(UNUSED_PHANTOM_MAX_SPAN_MS, phantomCutoff, staleCutoff)
    .all();

  const rows = results || [];
  let phantomCount = 0;
  let staleCount = 0;
  for (const r of rows) {
    const lastSeen = Number(r.last_seen_at) || 0;
    const firstSeen = Number(r.first_seen_at) || 0;
    if (lastSeen <= staleCutoff) {
      staleCount += 1;
    } else if (lastSeen - firstSeen < UNUSED_PHANTOM_MAX_SPAN_MS) {
      phantomCount += 1;
    }
  }

  const sampleNames = rows.slice(0, 12).map((r) => `${r.emoji || "👤"} ${r.name}`);

  if (dryRun) {
    return jsonResponse({
      ok: true,
      dryRun: true,
      count: rows.length,
      phantomCount,
      staleCount,
      sampleNames,
    });
  }

  let releasedCount = 0;
  if (rows.length > 0) {
    const delRes = await env.DB
      .prepare(`DELETE FROM identities WHERE ${UNUSED_IDENTITIES_WHERE_SQL}`)
      .bind(UNUSED_PHANTOM_MAX_SPAN_MS, phantomCutoff, staleCutoff)
      .run();
    releasedCount = delRes?.meta?.changes ?? 0;
    if (releasedCount > 0) {
      await env.DB.batch(catOrphanRemovalStatements(env.DB));
      invalidateLeaderboardCache();
      invalidateOnlineUsersCache();
      invalidateTakenNamesCache();
    }
  }

  return jsonResponse({
    ok: true,
    dryRun: false,
    releasedCount,
    phantomCount,
    staleCount,
  });
}

async function handlePostFeedback(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const author = String(body.author || "").trim();
  const emoji = String(body.emoji || "💬").trim();
  const category = String(body.category || "").trim();
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  if (!text) return errorResponse("Feedback text is required", 400);
  if (text.length > MAX_FEEDBACK_CHARS) {
    return errorResponse(`Feedback is too long (max ${MAX_FEEDBACK_CHARS} chars)`, 400);
  }

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret, {
    name: author,
    emoji,
    category,
  });
  if (!auth.ok) {
    if (auth.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: auth.error }, 409);
    }
    return authFailureResponse(auth);
  }

  const now = Date.now();
  const feedbackId = `fb_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const finalAuthor = author || "אנונימי";

  await env.DB
    .prepare(
      `INSERT INTO user_feedback (feedback_id, user_id, author, emoji, category, text, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(feedbackId, userId, finalAuthor, emoji, category, text, now)
    .run();

  return jsonResponse({ ok: true, feedbackId, createdAt: now });
}

async function handleAdminFeedback(env) {
  const { results } = await env.DB
    .prepare(
      `SELECT feedback_id, user_id, author, emoji, category, text, created_at
       FROM user_feedback
       ORDER BY created_at DESC
       LIMIT 500`
    )
    .all();

  const feedback = (results || []).map((row) => ({
    feedbackId: row.feedback_id,
    userId: row.user_id,
    author: row.author || "אנונימי",
    emoji: row.emoji || "💬",
    category: row.category || "",
    text: row.text || "",
    createdAt: Number(row.created_at) || 0,
  }));

  return jsonResponse({ ok: true, feedback });
}

async function resolveOverrideActor(request, env, actorAuth) {
  if (actorAuth?.actorType === "supervisor") {
    return {
      userId: String(actorAuth.userId || "").trim(),
      name: String(actorAuth.identity?.name || "מפקח").trim() || "מפקח",
      emoji: String(actorAuth.identity?.emoji || "🎓").trim() || "🎓",
      role: "supervisor",
    };
  }

  const adminAuth = actorAuth?.adminAuth || {};
  if (adminAuth.userName) {
    return {
      userId: String(adminAuth.userId || "").trim(),
      name: String(adminAuth.userName).trim(),
      emoji: String(adminAuth.userEmoji || "🛡️").trim() || "🛡️",
      role: "admin",
    };
  }

  const reqUserId = String(request.headers.get("X-User-Id") || "").trim();
  const reqSecret = String(request.headers.get("X-Client-Secret") || "");
  if (reqUserId && reqSecret) {
    const identAuth = await verifyExistingClientSecret(env.DB, reqUserId, reqSecret, { touchPresence: false }).catch(
      () => null
    );
    if (identAuth?.ok && identAuth.identity?.name) {
      return {
        userId: String(identAuth.identity.user_id || reqUserId).trim(),
        name: String(identAuth.identity.name).trim(),
        emoji: String(identAuth.identity.emoji || "🛡️").trim() || "🛡️",
        role: "admin",
      };
    }
  }

  return {
    userId: String(adminAuth.userId || "").trim(),
    name: "מנהל",
    emoji: "🛡️",
    role: "admin",
  };
}

async function handleAdminPutOverride(request, env, qId, actorAuth = null) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const actor = await resolveOverrideActor(request, env, actorAuth);

  const existingRow = await env.DB
    .prepare(
      "SELECT q_id, hidden, stem, options_json, correct_json, all_accepted, appeal_note, subject, topic FROM question_overrides WHERE q_id = ?"
    )
    .bind(qId)
    .first();

  const hidden = body.hidden !== undefined ? (body.hidden ? 1 : 0) : existingRow ? existingRow.hidden : 0;
  const stem = body.stem !== undefined ? (body.stem === null ? null : String(body.stem)) : existingRow?.stem ?? null;

  let optionsJson = existingRow?.options_json ?? null;
  if (body.options !== undefined) {
    if (body.options === null) {
      optionsJson = null;
    } else if (Array.isArray(body.options) && body.options.length >= 2 && body.options.length <= 6) {
      const letters = ["א", "ב", "ג", "ד", "ה", "ו"];
      const sanitized = body.options.map((opt, idx) => ({
        letter: letters[idx] || String(opt?.letter || ""),
        text: String(opt?.text ?? opt ?? "").trim(),
      }));
      optionsJson = JSON.stringify(sanitized);
    } else {
      return errorResponse("options must be an array of 2..6 items", 400);
    }
  }

  let correctJson = existingRow?.correct_json ?? null;
  if (body.correct !== undefined) {
    if (body.correct === null) {
      correctJson = null;
    } else if (Array.isArray(body.correct) && body.correct.length >= 1) {
      const sanitized = Array.from(
        new Set(body.correct.map((x) => Number(x)).filter((x) => Number.isInteger(x) && x >= 0 && x < 6))
      ).sort((a, b) => a - b);
      if (sanitized.length === 0) return errorResponse("At least one valid correct index required", 400);
      correctJson = JSON.stringify(sanitized);
    } else {
      return errorResponse("correct must be a non-empty array of indices", 400);
    }
  }

  const allAccepted =
    body.allAccepted !== undefined
      ? body.allAccepted === null
        ? null
        : body.allAccepted
        ? 1
        : 0
      : existingRow?.all_accepted ?? null;

  const appealNote =
    body.appealNote !== undefined
      ? body.appealNote === null
        ? null
        : String(body.appealNote)
      : existingRow?.appeal_note ?? null;

  const subject =
    body.subject !== undefined
      ? body.subject === null
        ? null
        : String(body.subject).trim()
      : existingRow?.subject ?? null;

  const topic =
    body.topic !== undefined
      ? body.topic === null
        ? null
        : String(body.topic).trim().slice(0, 120)
      : existingRow?.topic ?? null;

  const updatedAt = Date.now();

  await env.DB
    .prepare(
      `INSERT INTO question_overrides
         (q_id, hidden, stem, options_json, correct_json, all_accepted, appeal_note, subject, topic, updated_at, updated_by_user_id, updated_by_name, updated_by_emoji, updated_by_role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(q_id) DO UPDATE SET
         hidden = excluded.hidden,
         stem = excluded.stem,
         options_json = excluded.options_json,
         correct_json = excluded.correct_json,
         all_accepted = excluded.all_accepted,
         appeal_note = excluded.appeal_note,
         subject = excluded.subject,
         topic = excluded.topic,
         updated_at = excluded.updated_at,
         updated_by_user_id = excluded.updated_by_user_id,
         updated_by_name = excluded.updated_by_name,
         updated_by_emoji = excluded.updated_by_emoji,
         updated_by_role = excluded.updated_by_role`
    )
    .bind(
      qId,
      hidden,
      stem,
      optionsJson,
      correctJson,
      allAccepted,
      appealNote,
      subject,
      topic,
      updatedAt,
      actor.userId,
      actor.name,
      actor.emoji,
      actor.role
    )
    .run();
  await bumpCommunityVersion(env.DB, overrideChange(qId), updatedAt);

  const savedRow = await env.DB
    .prepare(
      "SELECT q_id, hidden, stem, options_json, correct_json, all_accepted, appeal_note, subject, topic, updated_at, updated_by_user_id, updated_by_name, updated_by_emoji, updated_by_role FROM question_overrides WHERE q_id = ?"
    )
    .bind(qId)
    .first();

  return jsonResponse({ ok: true, qId, override: formatOverrideRow(savedRow) });
}

const DR_HATUL_NOTE_USER_ID = "dr-hatul";
const DR_HATUL_NOTE_AUTHOR = 'ד"ר חתול';
const DR_HATUL_NOTE_EMOJI = "🐱";
const DR_HATUL_NOTE_CATEGORY = "AI";

async function handleAdminPutDrHatulNote(request, env, qId) {
  const safeQId = String(qId || "").trim();
  if (!safeQId || safeQId.length > 120) {
    return errorResponse("Invalid qId", 400);
  }
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const rawText = typeof body.text === "string" ? body.text.trim() : "";
  if (!rawText) {
    return errorResponse("Note text is required", 400);
  }
  if (rawText.length > 8000) {
    return errorResponse("Note is too long (max 8000 chars)", 400);
  }

  const existingRow = await env.DB
    .prepare("SELECT text, images_json, updated_at FROM community_notes WHERE q_id = ? AND user_id = ?")
    .bind(safeQId, DR_HATUL_NOTE_USER_ID)
    .first();
  const existingImages = parseNoteImagesJson(existingRow?.images_json);
  const wasCounted = noteRowCountsForLeaderboard(existingRow);
  const prevNoteUpdatedAt = Number(existingRow?.updated_at) || 0;

  const updatedAt = Date.now();
  await env.DB
    .prepare(
      `INSERT INTO community_notes (q_id, user_id, author, emoji, category, text, images_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, '[]', ?)
       ON CONFLICT(q_id, user_id) DO UPDATE SET
         author = excluded.author,
         emoji = excluded.emoji,
         category = excluded.category,
         text = excluded.text,
         updated_at = excluded.updated_at`
    )
    .bind(
      safeQId,
      DR_HATUL_NOTE_USER_ID,
      DR_HATUL_NOTE_AUTHOR,
      DR_HATUL_NOTE_EMOJI,
      DR_HATUL_NOTE_CATEGORY,
      rawText,
      updatedAt
    )
    .run();

  await bumpCommunityVersion(env.DB, noteChange(safeQId, DR_HATUL_NOTE_USER_ID), updatedAt);
  if (!wasCounted) {
    adjustLeaderboardNotesInCache(
      DR_HATUL_NOTE_USER_ID,
      1,
      {
        name: DR_HATUL_NOTE_AUTHOR,
        emoji: DR_HATUL_NOTE_EMOJI,
        category: DR_HATUL_NOTE_CATEGORY,
      },
      updatedAt
    );
  }
  await createHelpNotificationsForExplanation(env.DB, {
    qId: safeQId,
    eventType: "note",
    actorUserId: DR_HATUL_NOTE_USER_ID,
    actorName: DR_HATUL_NOTE_AUTHOR,
    actorEmoji: DR_HATUL_NOTE_EMOJI,
    now: updatedAt,
    isEdit: wasCounted,
    prevNoteUpdatedAt,
  }).catch(() => {});

  return jsonResponse({
    ok: true,
    qId: safeQId,
    userId: DR_HATUL_NOTE_USER_ID,
    note: {
      author: DR_HATUL_NOTE_AUTHOR,
      emoji: DR_HATUL_NOTE_EMOJI,
      category: DR_HATUL_NOTE_CATEGORY,
      text: rawText,
      images: existingImages,
      updatedAt,
    },
  });
}

async function handleAdminImportLegacy(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const notes = body.notes && typeof body.notes === "object" ? body.notes : {};
  const problems = body.problems && typeof body.problems === "object" ? body.problems : {};
  const now = Date.now();
  const statements = [];
  const seenUsers = new Map();

  let notesImported = 0;
  let problemsImported = 0;

  for (const [qId, byUser] of Object.entries(notes)) {
    if (!byUser || typeof byUser !== "object") continue;
    for (const [userId, entry] of Object.entries(byUser)) {
      if (!entry || typeof entry !== "object") continue;
      const text = typeof entry.text === "string" ? entry.text : "";
      if (!text.trim()) continue;
      const author = String(entry.author || "אנונימי").trim();
      const emoji = String(entry.emoji || "💬").trim();
      const category = String(entry.category || "").trim();
      const updatedAt = Number(entry.updatedAt) || now;

      statements.push(
        env.DB
          .prepare(
            `INSERT INTO community_notes (q_id, user_id, author, emoji, category, text, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(q_id, user_id) DO UPDATE SET
               author = excluded.author,
               emoji = excluded.emoji,
               category = excluded.category,
               text = excluded.text,
               updated_at = excluded.updated_at
             WHERE excluded.updated_at >= community_notes.updated_at`
          )
          .bind(qId, userId, author, emoji, category, text, updatedAt)
      );
      notesImported++;

      if (!seenUsers.has(userId)) {
        seenUsers.set(userId, { name: author, emoji, category, ts: updatedAt });
      }
    }
  }

  for (const [qId, byUser] of Object.entries(problems)) {
    if (!byUser || typeof byUser !== "object") continue;
    for (const [userId, entry] of Object.entries(byUser)) {
      if (!entry || typeof entry !== "object") continue;
      const type = String(entry.type || "").trim();
      if (!VALID_PROBLEM_TYPES.has(type)) continue;
      const text = typeof entry.text === "string" ? entry.text.trim() : "";
      if (type !== "out_of_material" && !text) continue;
      const author = String(entry.author || "אנונימי").trim();
      const emoji = String(entry.emoji || "⚠️").trim();
      const category = String(entry.category || "").trim();
      const updatedAt = Number(entry.updatedAt) || now;

      statements.push(
        env.DB
          .prepare(
            `INSERT INTO community_problems (q_id, user_id, type, text, author, emoji, category, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(q_id, user_id) DO UPDATE SET
               type = excluded.type,
               text = excluded.text,
               author = excluded.author,
               emoji = excluded.emoji,
               category = excluded.category,
               updated_at = excluded.updated_at
             WHERE excluded.updated_at >= community_problems.updated_at`
          )
          .bind(qId, userId, type, text, author, emoji, category, updatedAt)
      );
      problemsImported++;

      if (!seenUsers.has(userId)) {
        seenUsers.set(userId, { name: author, emoji, category, ts: updatedAt });
      }
    }
  }

  for (const [userId, info] of seenUsers.entries()) {
    statements.push(
      env.DB
        .prepare(
          `INSERT OR IGNORE INTO identities (user_id, name, emoji, category, client_secret_hash, first_seen_at, last_seen_at)
           VALUES (?, ?, ?, ?, NULL, ?, ?)`
        )
        .bind(userId, info.name, info.emoji, info.category, info.ts, info.ts)
    );
  }

  // D1 batch executes in chunks safely
  const CHUNK_SIZE = 50;
  for (let i = 0; i < statements.length; i += CHUNK_SIZE) {
    await env.DB.batch(statements.slice(i, i + CHUNK_SIZE));
  }
  if (notesImported > 0 || problemsImported > 0) {
    await bumpCommunityVersion(env.DB, null, now);
    invalidateLeaderboardCache();
  } else if (seenUsers.size > 0) {
    invalidateLeaderboardCache();
  }
  if (seenUsers.size > 0) {
    invalidateOnlineUsersCache();
    invalidateTakenNamesCache();
  }

  return jsonResponse({
    ok: true,
    notesImported,
    problemsImported,
    identitiesSeeded: seenUsers.size,
  });
}

const CUSTOM_QUESTION_MAX_BATCH = 60;
const CUSTOM_QUESTION_MAX_PENDING_PER_USER = 80;
const CUSTOM_QUESTION_MAX_SUBMITS_PER_HOUR = 120;
const CUSTOM_QUESTION_DEFAULT_PRACTICE_EXAM = "תרגוליישן";

function normalizeCustomDifficulty(raw) {
  if (raw === null || raw === undefined) return "";
  const s = String(raw).trim().toLowerCase().replace(/[\s_-]+/g, " ");
  if (!s) return "";
  if (s === "קל" || s === "קלה" || s === "easy" || s === "1" || s === "בסיסי" || s === "בסיסית") return "קל";
  if (s === "בינוני" || s === "בינונית" || s === "medium" || s === "med" || s === "moderate" || s === "2") return "בינוני";
  if (s === "קשה" || s === "hard" || s === "difficult" || s === "3") return "קשה";
  if (s === "מאתגר" || s === "מאתגרת" || s === "challenging" || s === "challenge" || s === "very hard" || s === "expert" || s === "4") return "מאתגר";
  return "";
}

function parseJsonArraySafe(raw) {
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatCustomQuestionRow(r, { publicOnly = false } = {}) {
  const options = parseJsonArraySafe(r.options_json).map((o) => String(o || "").trim()).filter(Boolean);
  const correct = parseJsonArraySafe(r.correct_json)
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n >= 0 && n < options.length);
  const images = parseJsonArraySafe(r.images_json).filter((img) => {
    if (typeof img === "string") return Boolean(img.trim());
    return Boolean(img && typeof img === "object" && (img.url || img.imageId));
  });
  const base = {
    id: r.q_id,
    kind: r.kind === "exam" ? "exam" : "practice",
    examName: String(r.exam_name || CUSTOM_QUESTION_DEFAULT_PRACTICE_EXAM).trim() || CUSTOM_QUESTION_DEFAULT_PRACTICE_EXAM,
    subject: String(r.subject || "").trim(),
    topic: String(r.topic || "").trim(),
    difficulty: normalizeCustomDifficulty(r.difficulty),
    stem: String(r.stem || ""),
    options,
    correct,
    allAccepted: Boolean(r.all_accepted),
    appealNote: String(r.appeal_note || ""),
    explanation: String(r.explanation || ""),
    images,
    submittedBy: {
      userId: String(r.submitted_by_user_id || ""),
      name: String(r.submitted_by_name || ""),
      emoji: String(r.submitted_by_emoji || ""),
      category: String(r.submitted_by_category || ""),
    },
    createdAt: Number(r.created_at) || 0,
    updatedAt: Number(r.updated_at) || 0,
  };
  if (publicOnly) return base;
  return {
    ...base,
    status: String(r.status || "pending"),
    reviewNote: String(r.review_note || ""),
    reviewedAt: Number(r.reviewed_at) || 0,
    reviewedBy: r.reviewed_by_name
      ? {
          userId: String(r.reviewed_by_user_id || ""),
          name: String(r.reviewed_by_name || ""),
          emoji: String(r.reviewed_by_emoji || ""),
          role: String(r.reviewed_by_role || ""),
        }
      : null,
  };
}

function sanitizeCustomQuestionImages(rawImages, env) {
  if (!Array.isArray(rawImages)) return { images: [], imageIds: [] };
  const publicBase = getNoteImagesBaseUrl(env);
  const images = [];
  const imageIds = [];
  for (const item of rawImages.slice(0, 3)) {
    if (typeof item === "string") {
      const s = item.trim().slice(0, 500);
      if (!s) continue;
      if (s.startsWith("assets/") || s.startsWith("/api/note-images/") || (publicBase && s.startsWith(publicBase + "/"))) {
        images.push(s);
      }
    } else if (item && typeof item === "object") {
      const imageId = String(item.imageId || "").trim().slice(0, 80);
      const url = String(item.url || "").trim().slice(0, 500);
      const safeUrl =
        url && (url.startsWith("/api/note-images/") || (publicBase && url.startsWith(publicBase + "/")))
          ? url
          : imageId
            ? (publicBase ? `${publicBase}/notes/${imageId}.webp` : `/api/note-images/${encodeURIComponent(imageId)}`)
            : "";
      if (safeUrl) {
        images.push(safeUrl);
        if (imageId) imageIds.push(imageId);
      }
    }
  }
  return { images, imageIds };
}

function validateCustomQuestionInput(raw, env) {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "מבנה שאלה לא תקין" };
  }
  const kind = raw.kind === "exam" ? "exam" : "practice";
  const defaultExamName = kind === "practice" ? CUSTOM_QUESTION_DEFAULT_PRACTICE_EXAM : "";
  const examName = String(raw.examName || raw.exam || defaultExamName).trim().slice(0, 80);
  if (kind === "exam" && !examName) {
    return { ok: false, error: "בשאלת מבחן חובה לציין שם מבחן / מועד" };
  }
  const subject = String(raw.subject || "").trim().slice(0, 60);
  if (!subject) {
    return { ok: false, error: "חובה לבחור נושא (מקצוע)" };
  }
  const topic = String(raw.topic || "").trim().slice(0, 100);
  const difficulty = normalizeCustomDifficulty(
    raw.difficulty !== undefined ? raw.difficulty : raw.level
  );
  const stem = String(raw.stem || "").trim().slice(0, 4000);
  if (stem.length < 4) {
    return { ok: false, error: "נוסח השאלה קצר מדי" };
  }
  const rawOptions = Array.isArray(raw.options) ? raw.options : [];
  const options = rawOptions.map((o) => String(o || "").trim().slice(0, 1000)).filter(Boolean);
  if (options.length < 2 || options.length > 6) {
    return { ok: false, error: "יש להזין בין 2 ל-6 מסיחים" };
  }
  const allAccepted = Boolean(raw.allAccepted);
  const rawCorrect = Array.isArray(raw.correct) ? raw.correct : [];
  const correct = Array.from(
    new Set(
      rawCorrect
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n >= 0 && n < options.length)
    )
  ).sort((a, b) => a - b);
  if (!allAccepted && correct.length === 0) {
    return { ok: false, error: "חובה לסמן לפחות תשובה נכונה אחת" };
  }
  const appealNote = String(raw.appealNote || "").trim().slice(0, 600);
  const explanation = String(raw.explanation || "").trim().slice(0, 2500);
  const { images, imageIds } = sanitizeCustomQuestionImages(raw.images, env);

  return {
    ok: true,
    value: {
      kind,
      examName: examName || CUSTOM_QUESTION_DEFAULT_PRACTICE_EXAM,
      subject,
      topic,
      difficulty,
      stem,
      options,
      correct,
      allAccepted,
      appealNote,
      explanation,
      images,
      imageIds,
    },
  };
}

function resolveActorInfo(actorAuth) {
  if (!actorAuth || !actorAuth.ok) {
    return { userId: "", name: "", emoji: "", role: "" };
  }
  if (actorAuth.actorType === "supervisor") {
    return {
      userId: String(actorAuth.userId || ""),
      name: String(actorAuth.identity?.name || "מפקח"),
      emoji: String(actorAuth.identity?.emoji || "🎓"),
      role: "supervisor",
    };
  }
  return {
    userId: String(actorAuth.adminAuth?.userId || ""),
    name: String(actorAuth.adminAuth?.userName || "מנהל"),
    emoji: String(actorAuth.adminAuth?.userEmoji || "🛡️"),
    role: "admin",
  };
}

async function resolveCustomQuestionActor(request, env, options = {}) {
  const { body = null, allowBind = false, touchPresence = false } = options || {};
  const authHeader = request.headers.get("Authorization") || "";
  if (authHeader.trim()) {
    const adminAuth = await verifyAdminToken(request, env);
    if (!adminAuth.valid) {
      return { ok: false, status: adminAuth.status, error: adminAuth.error };
    }
    const actorInfo = resolveActorInfo({ ok: true, actorType: "admin", adminAuth });
    const userId = String(
      actorInfo.userId || request.headers.get("X-User-Id") || body?.userId || "admin"
    )
      .trim()
      .slice(0, 80);
    return {
      ok: true,
      actorType: "admin",
      isPrivileged: true,
      userId,
      actorInfo,
      submitter: {
        userId,
        name: String(actorInfo.name || body?.author || "מנהל").trim().slice(0, 60),
        emoji: String(actorInfo.emoji || body?.emoji || "🛡️").trim().slice(0, 16),
        category: "",
      },
    };
  }

  const userId = String(request.headers.get("X-User-Id") || body?.userId || "").trim();
  const clientSecret = String(request.headers.get("X-Client-Secret") || body?.clientSecret || "");
  if (!userId || !clientSecret) {
    return { ok: false, status: 401, error: "יש לבחור כינוי פעיל כדי להעלות שאלות" };
  }

  const auth = allowBind
    ? await verifyOrBindClientSecret(
        env.DB,
        userId,
        clientSecret,
        {
          name: String(body?.author || "").trim().slice(0, 60),
          emoji: String(body?.emoji || "🩺").trim().slice(0, 16),
          category: String(body?.category || "").trim().slice(0, 40),
        },
        { touchPresence }
      )
    : await verifyExistingClientSecret(env.DB, userId, clientSecret, { touchPresence });

  if (!auth.ok) {
    return auth;
  }

  const isSupervisor = normalizeUserRole(auth.identity?.role) === "supervisor";
  const displayName = String(
    auth.identity?.name || body?.author || (isSupervisor ? "מפקח" : "אנונימי")
  )
    .trim()
    .slice(0, 60);
  const displayEmoji = String(
    auth.identity?.emoji || body?.emoji || (isSupervisor ? "🎓" : "🩺")
  )
    .trim()
    .slice(0, 16);
  const displayCategory = String(auth.identity?.category || body?.category || "").trim().slice(0, 40);

  return {
    ok: true,
    actorType: isSupervisor ? "supervisor" : "user",
    isPrivileged: isSupervisor,
    userId,
    actorInfo: {
      userId,
      name: displayName,
      emoji: displayEmoji,
      role: isSupervisor ? "supervisor" : "user",
    },
    submitter: {
      userId,
      name: displayName,
      emoji: displayEmoji,
      category: displayCategory,
    },
  };
}

async function handleSubmitCustomQuestions(request, env) {
  const body = await readJsonBody(request);
  if (!body) {
    return errorResponse("Invalid JSON", 400);
  }
  const rawList = Array.isArray(body.questions)
    ? body.questions
    : body.question && typeof body.question === "object"
      ? [body.question]
      : body.stem
        ? [body]
        : [];

  if (rawList.length === 0) {
    return errorResponse("לא נשלחו שאלות לשמירה", 400);
  }
  if (rawList.length > CUSTOM_QUESTION_MAX_BATCH) {
    return errorResponse(`ניתן להעלות עד ${CUSTOM_QUESTION_MAX_BATCH} שאלות בבת אחת`, 400);
  }

  // Admins & Supervisors ('מפקח') publish immediately; regular users submit for dashboard approval
  const actor = await resolveCustomQuestionActor(request, env, {
    body,
    allowBind: true,
    touchPresence: true,
  });
  if (!actor.ok) {
    if (actor.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: actor.error }, 409);
    }
    return authFailureResponse(actor);
  }

  const { isPrivileged, actorInfo, submitter } = actor;
  const now = Date.now();

  if (!isPrivileged) {
    const [pendingRow, hourlyRow] = await Promise.all([
      env.DB
        .prepare(
          "SELECT COUNT(*) AS cnt FROM custom_questions WHERE submitted_by_user_id = ? AND status = 'pending'"
        )
        .bind(submitter.userId)
        .first()
        .catch(() => ({ cnt: 0 })),
      env.DB
        .prepare(
          "SELECT COUNT(*) AS cnt FROM custom_questions WHERE submitted_by_user_id = ? AND created_at >= ?"
        )
        .bind(submitter.userId, now - 3600_000)
        .first()
        .catch(() => ({ cnt: 0 })),
    ]);

    const pendingCount = Number(pendingRow?.cnt) || 0;
    if (pendingCount + rawList.length > CUSTOM_QUESTION_MAX_PENDING_PER_USER) {
      return errorResponse(
        `יש לך כבר ${pendingCount} שאלות הממתינות לאישור (מקסימום ${CUSTOM_QUESTION_MAX_PENDING_PER_USER}). המתן לאישור מנהל או בטל הגשות ישנות.`,
        429
      );
    }
    const hourlyCount = Number(hourlyRow?.cnt) || 0;
    if (hourlyCount + rawList.length > CUSTOM_QUESTION_MAX_SUBMITS_PER_HOUR) {
      return errorResponse(
        `חרגת ממגבלת העלאת השאלות לשעה (${CUSTOM_QUESTION_MAX_SUBMITS_PER_HOUR}). נסה שוב מאוחר יותר.`,
        429
      );
    }
  }

  const validated = [];
  for (let i = 0; i < rawList.length; i++) {
    const check = validateCustomQuestionInput(rawList[i], env);
    if (!check.ok) {
      return errorResponse(`שאלה #${i + 1}: ${check.error}`, 400);
    }
    validated.push(check.value);
  }

  const autoApprove = isPrivileged && body.autoApprove !== false;
  const status = autoApprove ? "approved" : "pending";
  const stmts = [];
  const createdItems = [];
  const allImageIds = [];

  for (let i = 0; i < validated.length; i++) {
    const v = validated[i];
    const rand = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
    const prefix = v.kind === "exam" ? "cx" : "cp";
    const qId = `${prefix}_${now.toString(36)}_${rand}`;
    const ts = now + i;
    allImageIds.push(...v.imageIds);

    stmts.push(
      env.DB
        .prepare(
          `INSERT INTO custom_questions (
            q_id, kind, exam_name, subject, topic, difficulty, stem, options_json, correct_json,
            all_accepted, appeal_note, explanation, images_json, status,
            submitted_by_user_id, submitted_by_name, submitted_by_emoji, submitted_by_category,
            reviewed_by_user_id, reviewed_by_name, reviewed_by_emoji, reviewed_by_role,
            review_note, created_at, updated_at, reviewed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?)`
        )
        .bind(
          qId,
          v.kind,
          v.examName,
          v.subject,
          v.topic,
          v.difficulty,
          v.stem,
          JSON.stringify(v.options),
          JSON.stringify(v.correct),
          v.allAccepted ? 1 : 0,
          v.appealNote,
          v.explanation,
          JSON.stringify(v.images),
          status,
          submitter.userId,
          submitter.name,
          submitter.emoji,
          submitter.category,
          autoApprove ? actorInfo.userId : "",
          autoApprove ? actorInfo.name : "",
          autoApprove ? actorInfo.emoji : "",
          autoApprove ? actorInfo.role : "",
          ts,
          ts,
          autoApprove ? ts : 0
        )
    );

    createdItems.push({
      id: qId,
      kind: v.kind,
      examName: v.examName,
      subject: v.subject,
      topic: v.topic,
      difficulty: v.difficulty,
      stem: v.stem,
      options: v.options,
      correct: v.correct,
      allAccepted: v.allAccepted,
      appealNote: v.appealNote,
      explanation: v.explanation,
      images: v.images,
      status,
      submittedBy: submitter,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  for (let idx = 0; idx < stmts.length; idx += 30) {
    await env.DB.batch(stmts.slice(idx, idx + 30));
  }

  if (allImageIds.length > 0) {
    const imgStmts = Array.from(new Set(allImageIds)).map((imgId) =>
      isPrivileged
        ? env.DB.prepare("UPDATE note_images SET attached = 1 WHERE image_id = ?").bind(imgId)
        : env.DB.prepare("UPDATE note_images SET attached = 1 WHERE image_id = ? AND user_id = ?").bind(imgId, submitter.userId)
    );
    for (let idx = 0; idx < imgStmts.length; idx += 30) {
      await env.DB.batch(imgStmts.slice(idx, idx + 30)).catch(() => {});
    }
  }

  let customQuestionsVersion = null;
  if (autoApprove) {
    customQuestionsVersion = await bumpCustomQuestionsVersion(env.DB, createdItems.map((item) => item.id), now);
  }

  return jsonResponse({
    ok: true,
    count: createdItems.length,
    autoApproved: autoApprove,
    status,
    customQuestionsVersion,
    items: createdItems,
  });
}

async function handleGetMyCustomQuestions(request, env) {
  const actor = await resolveCustomQuestionActor(request, env, {
    allowBind: false,
    touchPresence: false,
  });
  if (!actor.ok) {
    if (actor.status === 404) {
      return jsonResponse({ ok: true, items: [] });
    }
    return authFailureResponse(actor);
  }
  const res = await env.DB
    .prepare(
      `SELECT * FROM custom_questions
       WHERE submitted_by_user_id = ?
       ORDER BY created_at DESC
       LIMIT 200`
    )
    .bind(actor.userId)
    .all()
    .catch(() => ({ results: [] }));
  const items = (res.results || []).map((r) => formatCustomQuestionRow(r));
  return jsonResponse({ ok: true, items });
}

async function handleDeleteOwnPendingCustomQuestion(request, env, qId) {
  const actor = await resolveCustomQuestionActor(request, env, {
    allowBind: false,
    touchPresence: false,
  });
  if (!actor.ok) {
    return authFailureResponse(actor);
  }
  const del = await env.DB
    .prepare("DELETE FROM custom_questions WHERE q_id = ? AND submitted_by_user_id = ? AND status = 'pending'")
    .bind(qId, actor.userId)
    .run();
  if (!(del?.meta?.changes > 0)) {
    return errorResponse("השאלה לא נמצאה או שכבר טופלה", 404);
  }
  return jsonResponse({ ok: true, deletedId: qId });
}

async function handleAdminListCustomQuestions(request, env) {
  const url = new URL(request.url);
  // Accepts one status, a comma-separated list, or "all". Each status is read
  // through its index, so rows outside the answer are never scanned.
  const known = ["pending", "approved", "rejected"];
  const asked = String(url.searchParams.get("status") || "all").split(",").map((s) => s.trim());
  const picked = known.filter((status) => asked.includes(status));
  const statuses = picked.length > 0 ? picked : known;
  // lite=1: skip counting the approved questions (a scan of the whole bank);
  // the client already holds them and counts them itself.
  const lite = url.searchParams.get("lite") === "1";
  const [countsRes, ...rowSets] = await Promise.all([
    env.DB
      .prepare(
        lite
          ? "SELECT status, COUNT(*) AS cnt FROM custom_questions WHERE status IN ('pending', 'rejected') GROUP BY status"
          : "SELECT status, COUNT(*) AS cnt FROM custom_questions GROUP BY status"
      )
      .all()
      .catch(() => ({ results: [] })),
    ...statuses.map((status) =>
      env.DB
        .prepare("SELECT * FROM custom_questions WHERE status = ? ORDER BY created_at DESC LIMIT 500")
        .bind(status)
        .all()
        .catch(() => ({ results: [] }))
    ),
  ]);

  const counts = { pending: 0, approved: 0, rejected: 0, all: 0 };
  for (const row of countsRes.results || []) {
    const cnt = Number(row.cnt) || 0;
    if (row.status === "pending" || row.status === "approved" || row.status === "rejected") {
      counts[row.status] = cnt;
    }
    counts.all += cnt;
  }
  if (lite) {
    counts.approved = null;
    counts.all = null;
  }

  const items = rowSets.flatMap((res) => res.results || []).map((r) => formatCustomQuestionRow(r));
  return jsonResponse({ ok: true, counts, items });
}

async function handleAdminUpdateCustomQuestion(request, env, qId, actorAuth) {
  const existing = await env.DB
    .prepare("SELECT * FROM custom_questions WHERE q_id = ?")
    .bind(qId)
    .first();
  if (!existing) {
    return errorResponse("השאלה לא נמצאה", 404);
  }

  const body = await readJsonBody(request);
  const mergedInput = {
    kind: body.kind !== undefined ? body.kind : existing.kind,
    examName: body.examName !== undefined ? body.examName : existing.exam_name,
    subject: body.subject !== undefined ? body.subject : existing.subject,
    topic: body.topic !== undefined ? body.topic : existing.topic,
    difficulty: body.difficulty !== undefined ? body.difficulty : existing.difficulty,
    stem: body.stem !== undefined ? body.stem : existing.stem,
    options: body.options !== undefined ? body.options : parseJsonArraySafe(existing.options_json),
    correct: body.correct !== undefined ? body.correct : parseJsonArraySafe(existing.correct_json),
    allAccepted: body.allAccepted !== undefined ? body.allAccepted : Boolean(existing.all_accepted),
    appealNote: body.appealNote !== undefined ? body.appealNote : existing.appeal_note,
    explanation: body.explanation !== undefined ? body.explanation : existing.explanation,
    images: body.images !== undefined ? body.images : parseJsonArraySafe(existing.images_json),
  };

  const check = validateCustomQuestionInput(mergedInput, env);
  if (!check.ok) {
    return errorResponse(check.error, 400);
  }
  const v = check.value;

  const nextStatus =
    body.status === "pending" || body.status === "approved" || body.status === "rejected"
      ? body.status
      : existing.status;
  const reviewNote = body.reviewNote !== undefined ? String(body.reviewNote || "").trim().slice(0, 500) : existing.review_note;
  const now = Date.now();
  const actor = resolveActorInfo(actorAuth);
  const statusChanged = nextStatus !== existing.status;

  await env.DB
    .prepare(
      `UPDATE custom_questions
       SET kind = ?, exam_name = ?, subject = ?, topic = ?, difficulty = ?, stem = ?,
           options_json = ?, correct_json = ?, all_accepted = ?, appeal_note = ?,
           explanation = ?, images_json = ?, status = ?, review_note = ?,
           reviewed_by_user_id = ?, reviewed_by_name = ?, reviewed_by_emoji = ?, reviewed_by_role = ?,
           updated_at = ?, reviewed_at = ?
       WHERE q_id = ?`
    )
    .bind(
      v.kind,
      v.examName,
      v.subject,
      v.topic,
      v.difficulty,
      v.stem,
      JSON.stringify(v.options),
      JSON.stringify(v.correct),
      v.allAccepted ? 1 : 0,
      v.appealNote,
      v.explanation,
      JSON.stringify(v.images),
      nextStatus,
      reviewNote,
      actor.userId,
      actor.name,
      actor.emoji,
      actor.role,
      now,
      statusChanged || nextStatus !== "pending" ? now : existing.reviewed_at,
      qId
    )
    .run();

  if (v.imageIds.length > 0) {
    const imgStmts = Array.from(new Set(v.imageIds)).map((imgId) =>
      env.DB.prepare("UPDATE note_images SET attached = 1 WHERE image_id = ?").bind(imgId)
    );
    await env.DB.batch(imgStmts).catch(() => {});
  }

  let customQuestionsVersion = null;
  if (existing.status === "approved" || nextStatus === "approved") {
    customQuestionsVersion = await bumpCustomQuestionsVersion(env.DB, [qId], now);
  }

  const updated = await env.DB.prepare("SELECT * FROM custom_questions WHERE q_id = ?").bind(qId).first();
  return jsonResponse({
    ok: true,
    customQuestionsVersion,
    item: formatCustomQuestionRow(updated),
  });
}

async function handleAdminBulkCustomQuestions(request, env, actorAuth) {
  const body = await readJsonBody(request);
  const action = String(body.action || "").trim();
  const qIds = Array.isArray(body.qIds)
    ? Array.from(new Set(body.qIds.map((id) => String(id || "").trim()).filter(Boolean))).slice(0, 100)
    : [];
  if (!qIds.length) {
    return errorResponse("לא נבחרו שאלות", 400);
  }
  if (action !== "approve" && action !== "reject" && action !== "delete") {
    return errorResponse("פעולה לא חוקית", 400);
  }

  const now = Date.now();
  const actor = resolveActorInfo(actorAuth);
  const reviewNote = String(body.reviewNote || "").trim().slice(0, 500);
  const stmts = [];

  if (action === "delete") {
    for (const qId of qIds) {
      stmts.push(env.DB.prepare("DELETE FROM custom_questions WHERE q_id = ?").bind(qId));
    }
  } else {
    const targetStatus = action === "approve" ? "approved" : "rejected";
    for (const qId of qIds) {
      stmts.push(
        env.DB
          .prepare(
            `UPDATE custom_questions
             SET status = ?, review_note = CASE WHEN ? != '' THEN ? ELSE review_note END,
                 reviewed_by_user_id = ?, reviewed_by_name = ?, reviewed_by_emoji = ?, reviewed_by_role = ?,
                 updated_at = ?, reviewed_at = ?
             WHERE q_id = ?`
          )
          .bind(targetStatus, reviewNote, reviewNote, actor.userId, actor.name, actor.emoji, actor.role, now, now, qId)
      );
    }
  }

  for (let idx = 0; idx < stmts.length; idx += 30) {
    await env.DB.batch(stmts.slice(idx, idx + 30));
  }

  const customQuestionsVersion = await bumpCustomQuestionsVersion(env.DB, qIds, now);
  return jsonResponse({ ok: true, action, count: qIds.length, customQuestionsVersion });
}

async function handleAdminDeleteCustomQuestion(env, qId) {
  const existing = await env.DB
    .prepare("SELECT status FROM custom_questions WHERE q_id = ?")
    .bind(qId)
    .first();
  if (!existing) {
    return errorResponse("השאלה לא נמצאה", 404);
  }
  await env.DB.prepare("DELETE FROM custom_questions WHERE q_id = ?").bind(qId).run();
  let customQuestionsVersion = null;
  if (existing.status === "approved") {
    customQuestionsVersion = await bumpCustomQuestionsVersion(env.DB, [qId]);
  }
  return jsonResponse({ ok: true, deletedId: qId, customQuestionsVersion });
}

function getUtcDayKey(ts = Date.now()) {
  return new Date(ts).toISOString().slice(0, 10);
}

function classifyEndpointBucket(path) {
  if (path === "/api/poll") return "/api/poll";
  if (path === "/api/bootstrap") return "/api/bootstrap";
  if (path === "/api/progress") return "/api/progress";
  if (path === "/api/online") return "/api/online";
  if (path === "/api/leaderboard") return "/api/leaderboard";
  if (path === "/api/identities/ping") return "/api/identities/ping";
  if (path === "/api/feedback") return "/api/feedback";
  if (path === "/api/health") return "/api/health";
  if (path === "/api/note-images" || path.startsWith("/api/note-images/")) return "/api/note-images/*";
  if (path.startsWith("/api/announcement-media/")) return "/api/announcement-media/*";
  if (path.startsWith("/api/sync/")) return "/api/sync/*";
  if (path.startsWith("/api/notes/")) return "/api/notes/*";
  if (path.startsWith("/api/note-replies/")) return "/api/note-replies/*";
  if (path.startsWith("/api/problems/")) return "/api/problems/*";
  if (path.startsWith("/api/problem-flags/")) return "/api/problem-flags/*";
  if (path.startsWith("/api/help-requests/")) return "/api/help-requests/*";
  if (path.startsWith("/api/help-follows/")) return "/api/help-follows/*";
  if (path.startsWith("/api/help/")) return "/api/help/*";
  if (path.startsWith("/api/custom-questions")) return "/api/custom-questions/*";
  if (path === "/api/cats" || path.startsWith("/api/cats/")) return "/api/cats/*";
  if (path.startsWith("/api/admin/")) return "/api/admin/*";
  return "other";
}

function wrapTrackedStatement(rawStmt) {
  const wrapResult = (promise) =>
    promise.then((res) => {
      if (res && typeof res === "object" && res.meta) {
        telemetryState.d1RowsRead += Number(res.meta.rows_read) || 0;
        telemetryState.d1RowsWritten += Number(res.meta.rows_written) || 0;
      }
      return res;
    });
  return {
    _raw: rawStmt,
    bind(...args) {
      return wrapTrackedStatement(rawStmt.bind(...args));
    },
    // D1's first() hides the row counts, so go through all() to meter it.
    async first(column) {
      const res = await wrapResult(rawStmt.all());
      const row = res?.results?.[0] ?? null;
      if (column === undefined || row === null) return row;
      if (!Object.prototype.hasOwnProperty.call(row, column)) {
        throw new Error(`D1_COLUMN_NOTFOUND: ${column}`);
      }
      return row[column];
    },
    all(...args) {
      return wrapResult(rawStmt.all(...args));
    },
    run(...args) {
      return wrapResult(rawStmt.run(...args));
    },
    raw(...args) {
      return rawStmt.raw(...args);
    },
  };
}

function wrapTrackedDb(rawDb) {
  if (!rawDb) return rawDb;
  return {
    prepare(sql) {
      return wrapTrackedStatement(rawDb.prepare(sql));
    },
    async batch(stmts) {
      const rawStmts = stmts.map((s) => (s && s._raw ? s._raw : s));
      const results = await rawDb.batch(rawStmts);
      if (Array.isArray(results)) {
        for (const r of results) {
          if (r && typeof r === "object" && r.meta) {
            telemetryState.d1RowsRead += Number(r.meta.rows_read) || 0;
            telemetryState.d1RowsWritten += Number(r.meta.rows_written) || 0;
          }
        }
      }
      return results;
    },
    exec(sql) {
      return rawDb.exec(sql);
    },
    dump() {
      return rawDb.dump();
    },
  };
}

function recordTelemetry(path, status, { preflight = false } = {}) {
  const now = Date.now();
  const day = getUtcDayKey(now);
  if (telemetryState.dayUtc && telemetryState.dayUtc !== day) {
    // Keep current counters for next flush under the previous day or roll over cleanly
    telemetryState.dayUtc = day;
  } else if (!telemetryState.dayUtc) {
    telemetryState.dayUtc = day;
  }
  telemetryState.requestsTotal += 1;
  if (status >= 400 && status < 500) telemetryState.errors4xx += 1;
  else if (status >= 500) telemetryState.errors5xx += 1;

  const bucket = preflight ? "preflight" : classifyEndpointBucket(path);
  telemetryState.endpoints[bucket] = (telemetryState.endpoints[bucket] || 0) + 1;
}

async function flushTelemetry(rawDb, force = false) {
  if (!rawDb) return;
  const now = Date.now();
  const hasPending =
    telemetryState.requestsTotal > 0 ||
    telemetryState.d1RowsRead > 0 ||
    telemetryState.d1RowsWritten > 0;
  if (!hasPending) return;

  if (
    !force &&
    telemetryState.requestsTotal < TELEMETRY_FLUSH_REQUESTS &&
    now - telemetryState.lastFlushAt < TELEMETRY_FLUSH_INTERVAL_MS
  ) {
    return;
  }

  const dayUtc = telemetryState.dayUtc || getUtcDayKey(now);
  const deltaReq = telemetryState.requestsTotal;
  const delta4xx = telemetryState.errors4xx;
  const delta5xx = telemetryState.errors5xx;
  const deltaRead = telemetryState.d1RowsRead;
  const deltaWrite = telemetryState.d1RowsWritten;
  const deltaEndpoints = { ...telemetryState.endpoints };

  // Reset synchronously before await so concurrent requests aren't lost or double-counted
  telemetryState.requestsTotal = 0;
  telemetryState.errors4xx = 0;
  telemetryState.errors5xx = 0;
  telemetryState.d1RowsRead = 0;
  telemetryState.d1RowsWritten = 0;
  telemetryState.endpoints = {};
  telemetryState.lastFlushAt = now;

  try {
    const existing = await rawDb
      .prepare("SELECT endpoints_json FROM telemetry_daily WHERE day_utc = ?")
      .bind(dayUtc)
      .first();
    const mergedEndpoints = parseJsonSafe(existing?.endpoints_json, {});
    for (const [k, v] of Object.entries(deltaEndpoints)) {
      mergedEndpoints[k] = (Number(mergedEndpoints[k]) || 0) + (Number(v) || 0);
    }
    await rawDb
      .prepare(
        `INSERT INTO telemetry_daily
           (day_utc, requests_total, errors_4xx, errors_5xx, d1_rows_read, d1_rows_written, endpoints_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(day_utc) DO UPDATE SET
           requests_total = requests_total + excluded.requests_total,
           errors_4xx = errors_4xx + excluded.errors_4xx,
           errors_5xx = errors_5xx + excluded.errors_5xx,
           d1_rows_read = d1_rows_read + excluded.d1_rows_read,
           d1_rows_written = d1_rows_written + excluded.d1_rows_written,
           endpoints_json = excluded.endpoints_json,
           updated_at = excluded.updated_at`
      )
      .bind(dayUtc, deltaReq, delta4xx, delta5xx, deltaRead, deltaWrite, JSON.stringify(mergedEndpoints), now)
      .run();
  } catch {
    // Never fail user requests due to telemetry persistence
  }
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, headers: res.headers, data };
  } catch (err) {
    return { ok: false, status: 0, headers: new Headers(), data: null, error: err?.message || "Fetch failed" };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGitHubMetrics(env, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && githubMetricsCache.data && now - githubMetricsCache.fetchedAt < EXTERNAL_METRICS_CACHE_TTL_MS) {
    return githubMetricsCache.data;
  }

  const headers = {
    "User-Agent": "mikbatz2-admin-dashboard",
    Accept: "application/vnd.github+json",
  };
  const hasToken = Boolean(env.GITHUB_TOKEN && String(env.GITHUB_TOKEN).trim());
  if (hasToken) {
    headers.Authorization = `Bearer ${String(env.GITHUB_TOKEN).trim()}`;
  }

  const base = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}`;
  const reqs = [
    fetchJsonWithTimeout(base, { headers }),
    fetchJsonWithTimeout(`${base}/deployments?per_page=5`, { headers }),
  ];
  if (hasToken) {
    reqs.push(
      fetchJsonWithTimeout(`${base}/traffic/views`, { headers }),
      fetchJsonWithTimeout(`${base}/traffic/clones`, { headers }),
      fetchJsonWithTimeout(`${base}/pages`, { headers })
    );
  }

  const [repoRes, depRes, viewsRes, clonesRes, pagesRes] = await Promise.all(reqs);

  const rlLimit = Number(repoRes.headers.get("x-ratelimit-limit")) || (hasToken ? 5000 : 60);
  const rlRemaining = repoRes.headers.has("x-ratelimit-remaining")
    ? Number(repoRes.headers.get("x-ratelimit-remaining"))
    : null;
  const rlResetSec = Number(repoRes.headers.get("x-ratelimit-reset")) || 0;

  const repo = repoRes.ok && repoRes.data
    ? {
        fullName: repoRes.data.full_name,
        private: Boolean(repoRes.data.private),
        sizeKb: Number(repoRes.data.size) || 0,
        stars: Number(repoRes.data.stargazers_count) || 0,
        forks: Number(repoRes.data.forks_count) || 0,
        openIssues: Number(repoRes.data.open_issues_count) || 0,
        defaultBranch: repoRes.data.default_branch || "main",
        pushedAt: repoRes.data.pushed_at || null,
        updatedAt: repoRes.data.updated_at || null,
        hasPages: Boolean(repoRes.data.has_pages),
        htmlUrl: repoRes.data.html_url || `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}`,
      }
    : null;

  const deployments = depRes?.ok && Array.isArray(depRes.data)
    ? depRes.data.map((d) => ({
        id: d.id,
        environment: d.environment,
        sha: d.sha,
        shortSha: String(d.sha || "").slice(0, 7),
        createdAt: d.created_at,
        creator: d.creator?.login || "",
      }))
    : [];

  const result = {
    ok: Boolean(repo),
    tokenConfigured: hasToken,
    error: repoRes.ok ? null : repoRes.error || `GitHub HTTP ${repoRes.status}`,
    rateLimit: {
      limit: rlLimit,
      remaining: rlRemaining,
      resetAt: rlResetSec ? rlResetSec * 1000 : 0,
    },
    repo,
    deployments,
    traffic: hasToken
      ? {
          views14d: viewsRes?.ok ? viewsRes.data : null,
          clones14d: clonesRes?.ok ? clonesRes.data : null,
          pages: pagesRes?.ok ? pagesRes.data : null,
        }
      : null,
    quotas: GITHUB_FREE_QUOTAS,
    fetchedAt: now,
  };

  if (repo) {
    githubMetricsCache = { fetchedAt: now, data: result };
  }
  return result;
}

async function fetchCloudflareOfficialAnalytics(env, forceRefresh = false) {
  const token = env.CF_API_TOKEN ? String(env.CF_API_TOKEN).trim() : "";
  if (!token) {
    return { configured: false, available: false, data: null };
  }
  const now = Date.now();
  if (!forceRefresh && cfAnalyticsCache.data && now - cfAnalyticsCache.fetchedAt < EXTERNAL_METRICS_CACHE_TTL_MS) {
    return cfAnalyticsCache.data;
  }

  const accountId = String(env.CF_ACCOUNT_ID || DEFAULT_CF_ACCOUNT_ID).trim();
  const dbId = String(env.CF_D1_DATABASE_ID || DEFAULT_D1_DATABASE_ID).trim();
  const dayStartIso = `${getUtcDayKey(now)}T00:00:00Z`;
  const dayEndIso = new Date(now).toISOString();
  const dayDate = getUtcDayKey(now);

  const query = `
    query AdminMetrics($accountTag: string!, $since: Time!, $until: Time!, $date: Date!, $dbId: string!) {
      viewer {
        accounts(filter: { accountTag: $accountTag }) {
          workersInvocationsAdaptive(limit: 100, filter: { datetime_geq: $since, datetime_leq: $until }) {
            sum { requests errors subrequests }
            quantiles { cpuTimeP50 cpuTimeP99 }
          }
          d1AnalyticsAdaptiveGroups(limit: 100, filter: { date_geq: $date, date_leq: $date, databaseId: $dbId }) {
            sum { readQueries writeQueries rowsRead rowsWritten }
          }
          d1StorageAdaptiveGroups(limit: 10, filter: { date_geq: $date, date_leq: $date, databaseId: $dbId }) {
            max { databaseSizeBytes }
          }
        }
      }
    }
  `;

  const res = await fetchJsonWithTimeout("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      variables: { accountTag: accountId, since: dayStartIso, until: dayEndIso, date: dayDate, dbId },
    }),
  });

  const acct = res.data?.data?.viewer?.accounts?.[0];
  if (!res.ok || !acct || (Array.isArray(res.data?.errors) && res.data.errors.length > 0)) {
    return {
      configured: true,
      available: false,
      error: res.data?.errors?.[0]?.message || res.error || `Cloudflare HTTP ${res.status}`,
      data: null,
    };
  }

  const workerGroups = acct.workersInvocationsAdaptive || [];
  const d1Groups = acct.d1AnalyticsAdaptiveGroups || [];
  const d1Storage = acct.d1StorageAdaptiveGroups || [];

  const sumReducer = (arr, keys) =>
    arr.reduce((acc, g) => {
      for (const k of keys) acc[k] = (acc[k] || 0) + (Number(g?.sum?.[k]) || 0);
      return acc;
    }, {});

  const workerSum = sumReducer(workerGroups, ["requests", "errors", "subrequests"]);
  const d1Sum = sumReducer(d1Groups, ["readQueries", "writeQueries", "rowsRead", "rowsWritten"]);
  const dbSizeBytes = d1Storage.reduce((mx, g) => Math.max(mx, Number(g?.max?.databaseSizeBytes) || 0), 0);

  const out = {
    configured: true,
    available: true,
    fetchedAt: now,
    data: {
      workerRequestsToday: workerSum.requests || 0,
      workerErrorsToday: workerSum.errors || 0,
      workerSubrequestsToday: workerSum.subrequests || 0,
      cpuTimeP50: workerGroups.reduce((mx, g) => Math.max(mx, Number(g?.quantiles?.cpuTimeP50) || 0), 0),
      cpuTimeP99: workerGroups.reduce((mx, g) => Math.max(mx, Number(g?.quantiles?.cpuTimeP99) || 0), 0),
      d1ReadQueriesToday: d1Sum.readQueries || 0,
      d1WriteQueriesToday: d1Sum.writeQueries || 0,
      d1RowsReadToday: d1Sum.rowsRead || 0,
      d1RowsWrittenToday: d1Sum.rowsWritten || 0,
      d1StorageBytes: dbSizeBytes,
    },
  };
  cfAnalyticsCache = { fetchedAt: now, data: out };
  return out;
}

async function getD1StorageAndCounts(rawDb) {
  const tableNames = [
    "identities",
    "user_progress",
    "community_notes",
    "note_images",
    "r2_monthly_usage",
    "note_replies",
    "community_problems",
    "problem_flags",
    "question_overrides",
    "user_feedback",
    "user_device_secrets",
    "custom_identities",
    "blocked_users",
    "admin_sessions",
    "version_releases",
    "telemetry_daily",
  ];

  const counts = {};
  await Promise.all(
    tableNames.map(async (tbl) => {
      try {
        const row = await rawDb.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`).first();
        counts[tbl] = Number(row?.cnt) || 0;
      } catch {
        counts[tbl] = 0;
      }
    })
  );

  let dbSizeBytes = 0;
  try {
    const [pageCountRow, pageSizeRow] = await Promise.all([
      rawDb.prepare("PRAGMA page_count").first(),
      rawDb.prepare("PRAGMA page_size").first(),
    ]);
    const pageCount = Number(pageCountRow?.page_count) || 0;
    const pageSize = Number(pageSizeRow?.page_size) || 4096;
    dbSizeBytes = pageCount * pageSize;
  } catch {
    dbSizeBytes = 0;
  }

  let progressBytes = 0;
  try {
    const row = await rawDb.prepare("SELECT COALESCE(SUM(LENGTH(progress_json)), 0) AS totalBytes FROM user_progress").first();
    progressBytes = Number(row?.totalBytes) || 0;
  } catch {
    progressBytes = 0;
  }

  if (!dbSizeBytes && progressBytes > 0) {
    dbSizeBytes = progressBytes;
  }

  let noteImagesBytes = 0;
  try {
    const row = await rawDb.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS totalBytes FROM note_images").first();
    noteImagesBytes = Number(row?.totalBytes) || 0;
  } catch {
    noteImagesBytes = 0;
  }

  return {
    dbSizeBytes,
    progressBytes,
    noteImagesCount: counts.note_images || 0,
    noteImagesBytes,
    tableCounts: counts,
  };
}

async function handleAdminMetrics(request, env, rawDb) {
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";

  await Promise.all([
    flushTelemetry(rawDb, true),
    flushR2PendingClassB(rawDb, true),
  ]);

  const todayUtc = getUtcDayKey();
  const [dailyRes, storageStats, r2Status, github, cloudflareOfficial] = await Promise.all([
    rawDb
      .prepare(
        `SELECT day_utc, requests_total, errors_4xx, errors_5xx, d1_rows_read, d1_rows_written, endpoints_json, updated_at
         FROM telemetry_daily
         ORDER BY day_utc DESC
         LIMIT 14`
      )
      .all()
      .catch(() => ({ results: [] })),
    getD1StorageAndCounts(rawDb),
    getR2QuotaStatus(rawDb),
    fetchGitHubMetrics(env, forceRefresh),
    fetchCloudflareOfficialAnalytics(env, forceRefresh),
  ]);

  const daily = (dailyRes?.results || []).map((r) => ({
    dayUtc: r.day_utc,
    requestsTotal: Number(r.requests_total) || 0,
    errors4xx: Number(r.errors_4xx) || 0,
    errors5xx: Number(r.errors_5xx) || 0,
    d1RowsRead: Number(r.d1_rows_read) || 0,
    d1RowsWritten: Number(r.d1_rows_written) || 0,
    endpoints: parseJsonSafe(r.endpoints_json, {}),
    updatedAt: Number(r.updated_at) || 0,
  }));

  const todayRow = daily.find((d) => d.dayUtc === todayUtc) || {
    dayUtc: todayUtc,
    requestsTotal: 0,
    errors4xx: 0,
    errors5xx: 0,
    d1RowsRead: 0,
    d1RowsWritten: 0,
    endpoints: {},
    updatedAt: 0,
  };

  return jsonResponse({
    ok: true,
    serverTime: Date.now(),
    todayUtc,
    cloudflare: {
      quotas: CLOUDFLARE_FREE_QUOTAS,
      telemetryToday: todayRow,
      dailyHistory: daily,
      storage: storageStats,
      r2: r2Status,
      official: cloudflareOfficial,
    },
    github,
  });
}

async function fetchGitHubVersions(env, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && githubVersionsCache.data && now - githubVersionsCache.fetchedAt < EXTERNAL_METRICS_CACHE_TTL_MS) {
    return githubVersionsCache.data;
  }

  const headers = {
    "User-Agent": "mikbatz2-admin-dashboard",
    Accept: "application/vnd.github+json",
  };
  if (env.GITHUB_TOKEN && String(env.GITHUB_TOKEN).trim()) {
    headers.Authorization = `Bearer ${String(env.GITHUB_TOKEN).trim()}`;
  }

  const base = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}`;
  const [commitsRes, depsRes] = await Promise.all([
    fetchJsonWithTimeout(`${base}/commits?per_page=20`, { headers }),
    fetchJsonWithTimeout(`${base}/deployments?per_page=10`, { headers }),
  ]);

  const deployments = depsRes.ok && Array.isArray(depsRes.data)
    ? depsRes.data.map((d) => ({
        id: d.id,
        environment: d.environment,
        sha: d.sha,
        shortSha: String(d.sha || "").slice(0, 7),
        createdAt: d.created_at,
      }))
    : [];

  const deployedShas = new Set(deployments.map((d) => d.sha).filter(Boolean));
  const commits = commitsRes.ok && Array.isArray(commitsRes.data)
    ? commitsRes.data.map((c) => ({
        sha: c.sha,
        shortSha: String(c.sha || "").slice(0, 7),
        message: String(c.commit?.message || "").split("\n")[0],
        author: c.commit?.author?.name || c.author?.login || "",
        date: c.commit?.author?.date || "",
        url: c.html_url || `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/commit/${c.sha}`,
        deployedToPages: deployedShas.has(c.sha),
      }))
    : [];

  const out = {
    ok: commitsRes.ok,
    error: commitsRes.ok ? null : commitsRes.error || `GitHub HTTP ${commitsRes.status}`,
    repo: `${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}`,
    commits,
    deployments,
    fetchedAt: now,
  };

  if (commitsRes.ok) {
    githubVersionsCache = { fetchedAt: now, data: out };
  }
  return out;
}

async function handleAdminVersions(request, env) {
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";

  const [syncMetaRow, releasesRes, github] = await Promise.all([
    env.DB.prepare("SELECT community_version, updated_at FROM sync_meta WHERE id = 1").first().catch(() => null),
    env.DB
      .prepare(
        `SELECT release_id, version, component, title, notes, commit_sha, created_at
         FROM version_releases
         ORDER BY created_at DESC
         LIMIT 100`
      )
      .all()
      .catch(() => ({ results: [] })),
    fetchGitHubVersions(env, forceRefresh),
  ]);

  const releases = (releasesRes?.results || []).map((r) => ({
    releaseId: r.release_id,
    version: r.version,
    component: r.component,
    title: r.title,
    notes: r.notes || "",
    commitSha: r.commit_sha || "",
    createdAt: Number(r.created_at) || 0,
  }));

  return jsonResponse({
    ok: true,
    serverTime: Date.now(),
    worker: {
      version: WORKER_VERSION,
      schemaVersion: WORKER_SCHEMA_VERSION,
      communityVersion: Number(syncMetaRow?.community_version) || 1,
      communityUpdatedAt: Number(syncMetaRow?.updated_at) || 0,
    },
    github,
    releases,
  });
}

async function handleAdminCreateVersionRelease(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const version = String(body.version || "").trim().slice(0, 48);
  const component = String(body.component || "all").trim().slice(0, 32);
  const title = String(body.title || "").trim().slice(0, 140);
  const notes = String(body.notes || "").trim().slice(0, 2000);
  const commitSha = String(body.commitSha || "").trim().slice(0, 64);

  if (!version || !title) {
    return errorResponse("יש להזין מספר גרסה וכותרת", 400);
  }

  const now = Date.now();
  const releaseId = `rel_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  await env.DB
    .prepare(
      `INSERT INTO version_releases (release_id, version, component, title, notes, commit_sha, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(releaseId, version, component || "all", title, notes, commitSha, now)
    .run();

  return jsonResponse({
    ok: true,
    release: {
      releaseId,
      version,
      component: component || "all",
      title,
      notes,
      commitSha,
      createdAt: now,
    },
  });
}

async function handleAdminDeleteVersionRelease(env, releaseId) {
  const delRes = await env.DB
    .prepare("DELETE FROM version_releases WHERE release_id = ?")
    .bind(releaseId)
    .run();
  return jsonResponse({ ok: true, deletedId: releaseId, deleted: (delRes?.meta?.changes ?? 0) > 0 });
}

async function handleAdminGetAnnouncement(env) {
  const now = Date.now();
  const meta = await getSyncMetaState(env.DB, now);
  return jsonResponse({
    ok: true,
    serverTime: now,
    announcement: meta.rawAnnouncement,
    activeAnnouncement: meta.announcement,
  });
}

async function handleUploadAnnouncementMedia(request, env) {
  if (!env.NOTE_IMAGES) {
    return errorResponse("אחסון מדיה (R2) אינו מוגדר בשרת", 503);
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > MAX_ANNOUNCEMENT_VIDEO_BYTES) {
    return errorResponse(`הקובץ גדול מדי (מקסימום ${Math.round(MAX_ANNOUNCEMENT_VIDEO_BYTES / (1024 * 1024))} MB לווידאו)`, 413);
  }

  let arrayBuf;
  try {
    arrayBuf = await request.arrayBuffer();
  } catch {
    return errorResponse("Failed to read media body", 400);
  }
  const bytes = new Uint8Array(arrayBuf);
  if (bytes.byteLength === 0) {
    return errorResponse("Empty media payload", 400);
  }
  if (bytes.byteLength > MAX_ANNOUNCEMENT_VIDEO_BYTES) {
    return errorResponse(`הקובץ גדול מדי (מקסימום ${Math.round(MAX_ANNOUNCEMENT_VIDEO_BYTES / (1024 * 1024))} MB לווידאו)`, 413);
  }

  const detected = detectAnnouncementMediaMagic(bytes);
  if (!detected) {
    return errorResponse("סוג קובץ לא נתמך (נתמכים WebP, JPEG, PNG, GIF, MP4 ו-WebM בלבד)", 400);
  }

  const maxBytes = detected.kind === "video" ? MAX_ANNOUNCEMENT_VIDEO_BYTES : MAX_ANNOUNCEMENT_MEDIA_BYTES;
  if (bytes.byteLength > maxBytes) {
    const label = detected.kind === "video" ? "לווידאו" : "לתמונה או GIF";
    return errorResponse(`הקובץ גדול מדי (מקסימום ${Math.round(maxBytes / (1024 * 1024))} MB ${label})`, 413);
  }

  const now = Date.now();
  const r2Quota = await getCachedR2QuotaStatus(env.DB, now, bytes.byteLength);
  if (r2Quota.blocked) {
    return errorResponse(r2Quota.blockedReason, 429, {
      quotaExceeded: true,
      quotaType: r2Quota.quotaType,
    });
  }

  const widthRaw = Number.parseInt(request.headers.get("X-Image-Width") || "0", 10);
  const heightRaw = Number.parseInt(request.headers.get("X-Image-Height") || "0", 10);
  const width = Number.isFinite(widthRaw) && widthRaw > 0 ? Math.min(10000, widthRaw) : 0;
  const height = Number.isFinite(heightRaw) && heightRaw > 0 ? Math.min(10000, heightRaw) : 0;

  const randPart = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const mediaId = `annm_${now.toString(36)}_${randPart}`;
  const filename = `${mediaId}.${detected.ext}`;
  const r2Key = `announcements/${filename}`;

  await env.NOTE_IMAGES.put(r2Key, bytes, {
    httpMetadata: {
      contentType: detected.mime,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });
  await incrementR2MonthlyOps(env.DB, { classA: 1 }, now);

  return jsonResponse({
    ok: true,
    media: {
      key: r2Key,
      filename,
      url: getAnnouncementMediaUrlForKey(env, r2Key),
      mime: detected.mime,
      ext: detected.ext,
      kind: detected.kind,
      bytes: bytes.byteLength,
      width,
      height,
    },
  });
}

async function handleGetAnnouncementMedia(request, env, ctx, filename) {
  if (!env.NOTE_IMAGES) {
    return errorResponse("R2 not configured", 503);
  }
  const match = String(filename || "").match(ANNOUNCEMENT_MEDIA_FILE_RE);
  if (!match) {
    return errorResponse("Invalid media filename", 400);
  }
  const safeName = match[1];
  const ext = match[2];
  const fallbackMime =
    ext === "mp4" ? "video/mp4" :
    ext === "webm" ? "video/webm" :
    ext === "gif" ? "image/gif" :
    ext === "png" ? "image/png" :
    ext === "jpg" ? "image/jpeg" :
    "image/webp";
  const r2Key = `announcements/${safeName}`;
  const rangeHeader = String(request.headers.get("Range") || "").trim();

  if (rangeHeader) {
    const rangeMatch = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
    if (!rangeMatch || (!rangeMatch[1] && !rangeMatch[2])) {
      return new Response(null, { status: 416, headers: { ...CORS_HEADERS } });
    }
    const now = Date.now();
    const r2Quota = await getCachedR2QuotaStatus(env.DB, now);
    if (r2Quota.quotaType === "classB") {
      return errorResponse(r2Quota.blockedReason, 429, { quotaExceeded: true, quotaType: "classB" });
    }
    const headObj = typeof env.NOTE_IMAGES.head === "function"
      ? await env.NOTE_IMAGES.head(r2Key)
      : await env.NOTE_IMAGES.get(r2Key);
    if (!headObj) {
      return errorResponse("Media not found", 404);
    }
    const total = Number(headObj.size);
    if (!Number.isFinite(total) || total <= 0) {
      return new Response(null, { status: 416, headers: { "Content-Range": "bytes */0", ...CORS_HEADERS } });
    }
    let start;
    let end;
    if (rangeMatch[1] === "") {
      const suffix = Number.parseInt(rangeMatch[2], 10);
      if (!Number.isFinite(suffix) || suffix <= 0) {
        return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}`, ...CORS_HEADERS } });
      }
      start = Math.max(0, total - suffix);
      end = total - 1;
    } else {
      start = Number.parseInt(rangeMatch[1], 10);
      end = rangeMatch[2] ? Math.min(total - 1, Number.parseInt(rangeMatch[2], 10)) : total - 1;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}`, ...CORS_HEADERS } });
    }
    const length = end - start + 1;
    const obj = await env.NOTE_IMAGES.get(r2Key, { range: { offset: start, length } });
    if (!obj) {
      return errorResponse("Media not found", 404);
    }
    await queueR2ClassBOp(env.DB, ctx, now);
    const headers = new Headers({
      "Content-Type": obj.httpMetadata?.contentType || headObj.httpMetadata?.contentType || fallbackMime,
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(length),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      ...CORS_HEADERS,
    });
    return new Response(obj.body, { status: 206, headers });
  }

  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(request.url, { method: "GET" });
  if (cache) {
    const cached = await cache.match(cacheKey).catch(() => null);
    if (cached) {
      const headers = new Headers(cached.headers);
      for (const [k, v] of Object.entries(CORS_HEADERS)) {
        headers.set(k, v);
      }
      return new Response(cached.body, { status: cached.status, headers });
    }
  }

  const now = Date.now();
  const r2Quota = await getCachedR2QuotaStatus(env.DB, now);
  if (r2Quota.quotaType === "classB") {
    return errorResponse(r2Quota.blockedReason, 429, { quotaExceeded: true, quotaType: "classB" });
  }

  const obj = await env.NOTE_IMAGES.get(r2Key);
  if (!obj) {
    return errorResponse("Media not found", 404);
  }

  await queueR2ClassBOp(env.DB, ctx, now);

  const headers = new Headers({
    "Content-Type": obj.httpMetadata?.contentType || fallbackMime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    ...CORS_HEADERS,
  });
  const response = new Response(obj.body, { status: 200, headers });

  if (cache && ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
  }

  return response;
}

async function handleAdminSetAnnouncement(request, env, auth) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const now = Date.now();
  const prevMeta = await getSyncMetaState(env.DB, now);
  const prevImageKey = prevMeta.rawAnnouncement?.imageKey || "";

  const title = String(body.title || "").trim().slice(0, 120);
  const message = String(body.message || "").trim().slice(0, 1000);
  const imageAlt = String(body.imageAlt || "").trim().slice(0, 200);
  const rawImageKey = typeof body.imageKey === "string" ? body.imageKey.trim() : "";
  const rawImageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";

  let imageKey = "";
  let imageUrl = "";
  let mediaType = "";

  if (rawImageKey) {
    imageKey = validateAnnouncementImageKey(rawImageKey);
    if (!imageKey) {
      return errorResponse("מזהה קובץ המדיה לא תקין", 400);
    }
    if (env.NOTE_IMAGES && typeof env.NOTE_IMAGES.head === "function") {
      const exists = await env.NOTE_IMAGES.head(imageKey).catch(() => null);
      if (!exists) {
        return errorResponse("קובץ המדיה לא נמצא בשרת — נסה להעלות מחדש", 400);
      }
    }
    imageUrl = getAnnouncementMediaUrlForKey(env, imageKey);
    if (ANNOUNCEMENT_VIDEO_EXT_RE.test(imageKey)) {
      mediaType = "video";
    }
  } else if (rawImageUrl) {
    imageUrl = validateAnnouncementImageUrl(rawImageUrl);
    if (!imageUrl) {
      return errorResponse("קישור המדיה לא תקין — יש להזין קישור https:// מלא", 400);
    }
    // If an admin re-submits a relative R2 URL directly without imageKey, keep it clean.
    const pathMatch = imageUrl.match(ANNOUNCEMENT_MEDIA_PATH_RE);
    if (pathMatch) {
      imageKey = `announcements/${pathMatch[1]}`;
    }
    if (body.mediaType === "video" || ANNOUNCEMENT_VIDEO_EXT_RE.test(imageKey) || isAnnouncementVideoUrl(imageUrl)) {
      mediaType = "video";
    }
  }

  if (!message && !imageUrl) {
    return errorResponse("יש להזין תוכן להודעה או לצרף תמונה, GIF או וידאו", 400);
  }

  const ttlRaw = Number(body.ttlMinutes);
  const ttlMinutes = Number.isFinite(ttlRaw) && ttlRaw > 0 ? Math.min(43200, Math.round(ttlRaw)) : 0;
  const expiresAt = ttlMinutes > 0 ? now + ttlMinutes * 60 * 1000 : 0;
  const id = `ann_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const announcement = {
    id,
    title,
    message,
    createdAt: now,
    expiresAt,
    createdByName: auth?.userName || "",
    createdByEmoji: auth?.userEmoji || "",
  };
  if (imageUrl) {
    announcement.imageUrl = imageUrl;
    if (mediaType === "video") announcement.mediaType = "video";
    if (imageAlt) announcement.imageAlt = imageAlt;
    if (imageKey) announcement.imageKey = imageKey;
  }

  await env.DB
    .prepare(
      `INSERT INTO sync_meta (id, community_version, updated_at, announcement_json)
       VALUES (1, 1, 0, ?)
       ON CONFLICT(id) DO UPDATE SET
         announcement_json = excluded.announcement_json`
    )
    .bind(JSON.stringify(announcement))
    .run();
  invalidateSyncMetaCache();

  if (prevImageKey && prevImageKey !== imageKey) {
    await deleteR2KeysSafe(env, [prevImageKey]);
    await purgeAnnouncementMediaCache(request.url, prevImageKey);
  }

  return jsonResponse({ ok: true, serverTime: now, announcement });
}

async function handleAdminClearAnnouncement(request, env) {
  const prevMeta = await getSyncMetaState(env.DB, Date.now());
  const prevImageKey = prevMeta.rawAnnouncement?.imageKey || "";

  await env.DB.prepare("UPDATE sync_meta SET announcement_json = '' WHERE id = 1").run();
  invalidateSyncMetaCache();

  if (prevImageKey) {
    await deleteR2KeysSafe(env, [prevImageKey]);
    await purgeAnnouncementMediaCache(request.url, prevImageKey);
  }

  return jsonResponse({ ok: true, cleared: true, serverTime: Date.now() });
}

// ---- Dr. Cat cosmetics: cat area (stage B) ----
// Points/ownership stay local; only the equipped outfit + level sync,
// and only for users who explicitly opted in ("show my cat to everyone").
// The catalog below mirrors cat-cosmetics.js; the Worker never trusts the
// client: every item id must exist and belong to its slot.
const CAT_CATALOG_BY_SLOT = {
  character: ["character-cat", "character-dog", "character-panda", "character-amoeba", "character-frog", "character-rooster", "character-goose", "character-owl", "character-dragonfly", "character-turtle", "character-fox", "character-penguin", "character-snail", "character-persian-leopard"],
  color: ["color-orange", "color-black", "color-white", "color-granuloma", "color-blue", "color-red", "color-pink", "color-honey-milk", "color-matcha-milk", "color-dewdrop", "color-coffee-cream", "color-reed", "color-sand-shell", "color-pine-cone", "color-glacier", "color-lettuce", "color-turquoise", "color-purple", "color-mint-choco", "color-desert-camo", "color-lava", "color-galaxy", "color-sunset", "color-aurora", "color-jellyfish", "color-firefly-night", "color-moonlit", "color-iridescent", "color-deep-ocean", "color-campfire-glow", "color-blizzard", "color-spiral-shell", "color-pistachio-tea", "color-monster", "color-gold", "color-rainbow"],
  hat: ["hat-none", "hat-surgical", "hat-headlamp", "hat-santa", "hat-beanie", "hat-chef", "hat-beret", "hat-sailor", "hat-lily-pad", "hat-hair-ribbon", "hat-feather", "hat-reed", "hat-shell", "hat-acorn", "hat-earmuffs", "hat-straw-garden", "hat-tambel", "hat-mushroom", "hat-petridish", "hat-tophat", "hat-swag-cap", "hat-nightcap", "hat-antennae", "hat-lifeguard", "hat-ranger", "hat-igloo", "hat-eyestalks", "hat-homefront-helmet", "hat-ears", "hat-crown", "hat-grad", "hat-astronaut", "hat-monster-horns", "hat-knight-helmet", "hat-halo", "hat-wizard"],
  glasses: ["glasses-none", "glasses-round", "glasses-safety", "glasses-3d", "glasses-mustache", "glasses-heart", "glasses-infinity", "glasses-aviator", "glasses-mustache-curly", "glasses-beard-goatee", "glasses-moon", "glasses-dew", "glasses-shell", "glasses-wood-frame", "glasses-icicle", "glasses-leaf", "glasses-sun", "glasses-pixel", "glasses-cloud", "glasses-xray", "glasses-magnifier", "glasses-frog-eyes", "glasses-mustache-thick", "glasses-swag-gold", "glasses-beard-full", "glasses-owl-eyes", "glasses-compound", "glasses-diving", "glasses-fox", "glasses-penguin", "glasses-spiral", "glasses-night-vision", "glasses-loupes", "glasses-monocle", "glasses-mustache-gold", "glasses-beard-viking", "glasses-gas-mask", "glasses-star", "glasses-knight-visor", "glasses-wizard-beard", "glasses-monster-eye"],
  shirt: ["shirt-none", "shirt-tee", "shirt-internal", "shirt-scrubs", "shirt-stripes", "shirt-ecg", "shirt-bamboo", "shirt-watermelon", "shirt-pond", "shirt-basketball", "shirt-books", "shirt-dragonfly", "shirt-surf", "shirt-plaid", "shirt-penguin", "shirt-lettuce", "shirt-pistachio", "shirt-sweater", "shirt-night", "shirt-sushi", "shirt-icecream", "shirt-dna", "shirt-piano", "shirt-moon", "shirt-wing-veins", "shirt-scales", "shirt-pine", "shirt-snowman", "shirt-snail-trail", "shirt-uniform", "shirt-monster", "shirt-hoodie", "shirt-hawaiian", "shirt-knight-tabard", "shirt-wizard"],
  pants: ["pants-none", "pants-jeans", "pants-cargo", "pants-checkered", "pants-corduroy", "pants-khaki", "pants-linen", "pants-stars", "pants-shallows", "pants-surf", "pants-ember", "pants-ice", "pants-garden", "pants-desert", "pants-scrubs", "pants-sweat", "pants-baggy", "pants-shorts", "pants-pajama", "pants-astronaut", "pants-ski", "pants-bubble", "pants-camo", "pants-tweed", "pants-segmented", "pants-sand", "pants-bark", "pants-snowboard", "pants-spiral", "pants-mamad-pajama", "pants-suit", "pants-knight", "pants-monster", "pants-wizard", "pants-rainbow"],
  coat: ["coat-none", "coat-white", "coat-blue", "coat-pockets", "coat-pink-lab", "coat-floral", "coat-pond-mist", "coat-lifeguard", "coat-ranger", "coat-parka", "coat-gardener", "coat-teal", "coat-rain", "coat-denim", "coat-tuxedo", "coat-librarian", "coat-protective-vest", "coat-long", "coat-black", "coat-neon", "coat-hazmat", "coat-poncho", "coat-fur", "coat-night-cloak", "coat-dragonfly-wings", "coat-turtle-shell", "coat-fox-tail", "coat-penguin-flippers", "coat-snail-shell", "coat-persian-carpet", "coat-cape", "coat-gold", "coat-wizard", "coat-knight-armor", "coat-monster-wings"],
  shoes: ["shoes-none", "shoes-sneakers", "shoes-crocs-pink", "shoes-boat", "shoes-soccer", "shoes-crocs", "shoes-ballet", "shoes-rain-boots", "shoes-owl-slippers", "shoes-pond-mud", "shoes-flipflops", "shoes-acorn", "shoes-snowshoes", "shoes-garden-clogs", "shoes-mamad-slippers", "shoes-boots", "shoes-socks", "shoes-climbing", "shoes-flippers", "shoes-platform", "shoes-high-tops", "shoes-moon-boots", "shoes-water-strider", "shoes-sandals", "shoes-fox-paws", "shoes-ice-skates", "shoes-slime-trail", "shoes-desert-boots", "shoes-running", "shoes-slippers", "shoes-roller", "shoes-monster-claws", "shoes-gold", "shoes-wizard", "shoes-knight-sabatons"],
  item: ["item-none", "item-stethoscope", "item-backpack", "item-balloon", "item-bamboo", "item-magnet", "item-lantern", "item-teapot", "item-cattail", "item-sand-bucket", "item-marshmallow", "item-snowball", "item-watering-can", "item-pistachio-bowl", "item-coffee", "item-hammer", "item-book", "item-umbrella", "item-microscope", "item-flask", "item-guitar", "item-boombox", "item-telescope", "item-pond-net", "item-surfboard", "item-acorn-basket", "item-hot-cocoa", "item-potted-sprout", "item-persian-tea", "item-ivcoffee", "item-syringe", "item-gold-chain", "item-headphones", "item-monster-tail", "item-knight-sword-shield", "item-wizard-staff"],
  pet: ["pet-none", "pet-kitten", "pet-tadpole", "pet-crab", "pet-squirrel", "pet-seal-pup", "pet-ladybug", "pet-peace-dove", "pet-dog", "pet-rooster", "pet-goose", "pet-bat"],
  bg: ["bg-clinic", "bg-library", "bg-garden", "bg-bamboo-forest", "bg-reef", "bg-pond", "bg-owl-tree", "bg-reed-pond", "bg-shell-bay", "bg-pine-forest", "bg-igloo", "bg-vegetable-garden", "bg-mamad", "bg-or", "bg-lab", "bg-ambulance", "bg-rooftop", "bg-beach", "bg-aquarium", "bg-observatory", "bg-petridish", "bg-jazz-club", "bg-graffiti", "bg-starry-meadow", "bg-dragonfly-dusk", "bg-tropical-island", "bg-campfire-night", "bg-glacier", "bg-mushroom-grove", "bg-iron-dome", "bg-monster-cave", "bg-space", "bg-knight-castle", "bg-wizard-tower"],
  fx: ["fx-none", "fx-bubbles", "fx-rain", "fx-autumn-leaves", "fx-spores", "fx-ripples", "fx-feathers", "fx-water-sparkles", "fx-wave-foam", "fx-embers", "fx-icicles", "fx-slime-sparkle", "fx-siren-waves", "fx-notes", "fx-sparkles", "fx-confetti", "fx-fireflies", "fx-butterflies", "fx-dna", "fx-snowflakes", "fx-bling", "fx-moon-dust", "fx-wing-glint", "fx-sand-sparkles", "fx-pine-needles", "fx-ice-crystals", "fx-pollen", "fx-interceptions", "fx-hearts", "fx-monster-toxic", "fx-knight-aura", "fx-wizard-magic", "fx-stars"],
};
const CAT_DEFAULT_EQUIPPED = {
  hat: "hat-none", glasses: "glasses-none", shirt: "shirt-none",
  pants: "pants-none", coat: "coat-none", shoes: "shoes-none",
  item: "item-none", pet: "pet-none", bg: "bg-clinic", fx: "fx-none",
  color: "color-orange", character: "character-cat",
};
// Minimum level per item (items not listed are level 1). Mirrors cat-cosmetics.js.
const CAT_ITEM_MIN_LEVEL = {
  "character-dog": 3, "character-panda": 3,
  "color-blue": 2, "color-red": 2, "color-pink": 2, "color-honey-milk": 2, "color-turquoise": 3, "color-purple": 3,
  "color-mint-choco": 3, "color-lava": 5, "color-galaxy": 5, "color-sunset": 5, "color-aurora": 5, "color-monster": 7,
  "color-gold": 8, "color-rainbow": 8,
  "hat-santa": 2, "hat-beanie": 2, "hat-chef": 2, "hat-beret": 2, "hat-mushroom": 3, "hat-ears": 4, "hat-crown": 5, "hat-grad": 5,
  "hat-astronaut": 5, "hat-monster-horns": 6, "hat-knight-helmet": 7, "hat-halo": 8, "hat-wizard": 9,
  "glasses-heart": 2, "glasses-sun": 3, "glasses-pixel": 3, "glasses-cloud": 3, "glasses-xray": 3, "glasses-loupes": 4, "glasses-monocle": 5,
  "glasses-star": 6, "glasses-knight-visor": 7, "glasses-wizard-beard": 8, "glasses-monster-eye": 10,
  "shirt-scrubs": 2, "shirt-stripes": 2, "shirt-ecg": 2, "shirt-bamboo": 2, "shirt-sweater": 3, "shirt-night": 3,
  "shirt-sushi": 3, "shirt-icecream": 3, "shirt-monster": 4, "shirt-hoodie": 5, "shirt-hawaiian": 5, "shirt-knight-tabard": 7,
  "shirt-wizard": 9,
  "pants-scrubs": 2, "pants-sweat": 2, "pants-shorts": 3, "pants-pajama": 3, "pants-astronaut": 3, "pants-ski": 3,
  "pants-suit": 5, "pants-knight": 5, "pants-monster": 6, "pants-wizard": 8, "pants-rainbow": 10,
  "coat-blue": 2, "coat-pockets": 2, "coat-pink-lab": 2, "coat-teal": 3, "coat-rain": 3, "coat-denim": 3, "coat-long": 4,
  "coat-black": 5, "coat-neon": 5, "coat-cape": 6, "coat-gold": 8, "coat-wizard": 8, "coat-knight-armor": 9,
  "coat-monster-wings": 10,
  "shoes-crocs": 2, "shoes-ballet": 2, "shoes-rain-boots": 2, "shoes-boots": 3, "shoes-socks": 3, "shoes-climbing": 3, "shoes-running": 4,
  "shoes-slippers": 5, "shoes-roller": 5, "shoes-monster-claws": 7, "shoes-gold": 8, "shoes-wizard": 8,
  "shoes-knight-sabatons": 9,
  "item-coffee": 2, "item-hammer": 3, "item-book": 3, "item-umbrella": 3, "item-microscope": 3, "item-ivcoffee": 4,
  "item-syringe": 5, "item-headphones": 6, "item-monster-tail": 7, "item-knight-sword-shield": 9,
  "item-wizard-staff": 10,
  "pet-kitten": 2, "pet-dog": 3,
  "bg-library": 2, "bg-garden": 2, "bg-bamboo-forest": 2, "bg-or": 3, "bg-lab": 3, "bg-ambulance": 4, "bg-rooftop": 5, "bg-beach": 5,
  "bg-aquarium": 5, "bg-observatory": 5, "bg-monster-cave": 6, "bg-space": 8, "bg-knight-castle": 8, "bg-wizard-tower": 10,
  "fx-notes": 2, "fx-sparkles": 3, "fx-confetti": 3, "fx-fireflies": 3, "fx-butterflies": 3, "fx-hearts": 5, "fx-monster-toxic": 5,
  "fx-knight-aura": 8, "fx-wizard-magic": 9, "fx-stars": 10,
  // Expansion of 2026-12-26
  "color-matcha-milk": 2, "color-jellyfish": 5, "hat-sailor": 2, "hat-petridish": 3, "glasses-infinity": 2,
  "glasses-magnifier": 3, "shirt-watermelon": 2, "shirt-dna": 3, "pants-bubble": 3, "coat-floral": 2,
  "coat-hazmat": 5, "shoes-flippers": 3, "item-flask": 3, "bg-reef": 2, "bg-petridish": 5, "fx-dna": 3,
  "character-amoeba": 3, "color-dewdrop": 2, "color-firefly-night": 5, "hat-lily-pad": 2, "hat-tophat": 3,
  "glasses-aviator": 2, "glasses-frog-eyes": 3, "shirt-pond": 2, "shirt-piano": 3, "pants-camo": 3,
  "coat-tuxedo": 3, "coat-poncho": 5, "shoes-platform": 3, "item-guitar": 3, "bg-pond": 2, "bg-jazz-club": 5,
  "fx-snowflakes": 3, "character-frog": 3, "glasses-mustache-curly": 2, "glasses-mustache-thick": 3,
  "glasses-mustache-gold": 5, "hat-swag-cap": 3, "glasses-swag-gold": 3, "shirt-basketball": 2,
  "pants-baggy": 2, "coat-fur": 5, "shoes-high-tops": 3, "item-gold-chain": 5, "item-boombox": 3,
  "bg-graffiti": 5, "fx-bling": 3, "character-rooster": 3, "character-goose": 3, "pet-rooster": 3,
  "pet-goose": 3, "hat-hair-ribbon": 2, "glasses-beard-goatee": 2, "glasses-beard-full": 3,
  "glasses-beard-viking": 5,
  // Expansion of 2026-12-27 (day 5: owl, bat & night/library set)
  "color-coffee-cream": 2, "color-moonlit": 5, "hat-feather": 2, "hat-nightcap": 3,
  "glasses-moon": 2, "glasses-owl-eyes": 3, "shirt-books": 2, "shirt-moon": 3,
  "pants-tweed": 3, "coat-librarian": 3, "coat-night-cloak": 5,
  "shoes-owl-slippers": 2, "shoes-moon-boots": 3, "item-telescope": 3,
  "bg-owl-tree": 2, "bg-starry-meadow": 5, "fx-moon-dust": 3,
  "character-owl": 3, "pet-bat": 3,
  // Expansion of 2026-12-28 (day 6: dragonfly, tadpole & pond/reeds set)
  "color-reed": 2, "color-iridescent": 5, "hat-reed": 2, "hat-antennae": 3,
  "glasses-dew": 2, "glasses-compound": 3, "shirt-dragonfly": 2, "shirt-wing-veins": 3,
  "pants-segmented": 3, "coat-pond-mist": 2, "coat-dragonfly-wings": 5,
  "shoes-pond-mud": 2, "shoes-water-strider": 3, "item-pond-net": 3,
  "bg-reed-pond": 2, "bg-dragonfly-dusk": 5, "fx-wing-glint": 3,
  "character-dragonfly": 3, "pet-tadpole": 2,
  // Expansion of 2026-12-29 (day 7: turtle, crab & beach/shell set)
  "color-sand-shell": 2, "color-deep-ocean": 5, "hat-shell": 2, "hat-lifeguard": 3,
  "glasses-diving": 3, "glasses-shell": 2, "shirt-surf": 2, "shirt-scales": 3,
  "pants-sand": 3, "coat-turtle-shell": 5, "coat-lifeguard": 2,
  "shoes-flipflops": 2, "shoes-sandals": 3, "item-surfboard": 3,
  "bg-shell-bay": 2, "bg-tropical-island": 5, "fx-sand-sparkles": 3,
  "character-turtle": 3, "pet-crab": 2,
  // Expansion of 2026-12-30 (day 8: fox, squirrel & pine forest/campfire set)
  "color-pine-cone": 2, "color-campfire-glow": 5, "hat-acorn": 2, "hat-ranger": 3,
  "glasses-wood-frame": 2, "glasses-fox": 3, "shirt-plaid": 2, "shirt-pine": 3,
  "pants-bark": 3, "coat-fox-tail": 5, "coat-ranger": 2,
  "shoes-acorn": 2, "shoes-fox-paws": 3, "item-acorn-basket": 3,
  "bg-pine-forest": 2, "bg-campfire-night": 5, "fx-pine-needles": 3,
  "character-fox": 3, "pet-squirrel": 2,
  // Expansion of 2026-12-31 (day 9: penguin, seal pup & ice/winter set)
  "color-glacier": 2, "color-blizzard": 5, "hat-earmuffs": 2, "hat-igloo": 3,
  "glasses-icicle": 2, "glasses-penguin": 3, "shirt-penguin": 2, "shirt-snowman": 3,
  "pants-snowboard": 3, "coat-penguin-flippers": 5, "coat-parka": 2,
  "shoes-ice-skates": 3, "shoes-snowshoes": 2, "item-hot-cocoa": 3,
  "bg-igloo": 2, "bg-glacier": 5, "fx-ice-crystals": 3,
  "character-penguin": 3, "pet-seal-pup": 2,
  // Expansion of 2027-01-01 (day 10: snail, ladybug & garden set)
  "color-lettuce": 2, "color-spiral-shell": 5, "hat-eyestalks": 3, "hat-straw-garden": 2,
  "glasses-spiral": 3, "glasses-leaf": 2, "shirt-lettuce": 2, "shirt-snail-trail": 3,
  "pants-spiral": 3, "coat-snail-shell": 5, "coat-gardener": 2,
  "shoes-garden-clogs": 2, "shoes-slime-trail": 3, "item-potted-sprout": 3,
  "bg-vegetable-garden": 2, "bg-mushroom-grove": 5, "fx-pollen": 3,
  "character-snail": 3, "pet-ladybug": 2,
  // Expansion of 2027-01-02 (day 11: Persian leopard, peace dove & home-front humor set)
  "color-desert-camo": 3, "color-pistachio-tea": 5, "hat-homefront-helmet": 3, "hat-tambel": 2,
  "glasses-gas-mask": 5, "glasses-night-vision": 3, "shirt-uniform": 3, "shirt-pistachio": 2,
  "pants-mamad-pajama": 3, "coat-protective-vest": 3, "coat-persian-carpet": 5,
  "shoes-mamad-slippers": 2, "shoes-desert-boots": 3, "item-persian-tea": 3,
  "bg-mamad": 2, "bg-iron-dome": 5, "fx-interceptions": 3,
  "character-persian-leopard": 3, "pet-peace-dove": 2,
};
const CAT_MAX_LIST_OFFSET = 10000;
// Mirrors UNDRESSED_AT in cat-shop.js: older cats get their first clothes back.
const CAT_UNDRESSED_AT = Date.parse("2026-12-22T12:10:00Z");
const CAT_WRITE_LIMIT_PER_HOUR = 30;
const CAT_LIKE_LIMIT_PER_DAY = 50;

function validateCatEquipped(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "equipped must be an object" };
  }
  const equipped = { ...CAT_DEFAULT_EQUIPPED };
  for (const [slot, id] of Object.entries(input)) {
    const allowed = CAT_CATALOG_BY_SLOT[slot];
    if (!allowed) return { ok: false, error: `Unknown slot: ${slot}` };
    if (typeof id !== "string" || !allowed.includes(id)) {
      return { ok: false, error: `Unknown item for slot ${slot}` };
    }
    equipped[slot] = id;
  }
  return { ok: true, equipped };
}

// The public nickname is always the registered identity name, never client input.
function catDisplayName(raw) {
  const name = String(raw || "")
    .replace(/[<>\u0000-\u001f\u007f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 40);
  return name || "דוקטור חתול";
}

function validateCatLevel(raw) {
  const level = Math.floor(Number(raw));
  if (!Number.isFinite(level) || level < 1 || level > 100) return null;
  return level;
}

async function catPublicId(userId) {
  // Opaque public id so API responses never expose another user's user_id.
  const hash = await sha256Hex(`mikbatz2-cat:${userId}`);
  return `cat_${hash.slice(0, 20)}`;
}

async function checkCatWriteRate(db, userId, now = Date.now()) {
  const windowMs = 60 * 60 * 1000;
  const row = await db
    .prepare("SELECT window_start, writes FROM cat_rate_limit WHERE user_id = ?")
    .bind(userId)
    .first();
  if (!row || now - Number(row.window_start) >= windowMs) {
    await db
      .prepare(
        `INSERT INTO cat_rate_limit (user_id, window_start, writes) VALUES (?, ?, 1)
         ON CONFLICT(user_id) DO UPDATE SET window_start = excluded.window_start, writes = 1`
      )
      .bind(userId, now)
      .run();
    return true;
  }
  if (Number(row.writes) >= CAT_WRITE_LIMIT_PER_HOUR) return false;
  await db
    .prepare("UPDATE cat_rate_limit SET writes = writes + 1 WHERE user_id = ?")
    .bind(userId)
    .run();
  return true;
}

// Every cat write requires an identity that already exists: this never creates one.
async function authenticateCatRequest(request, env, body = null) {
  const userId = String(request.headers.get("X-User-Id") || body?.userId || "").trim();
  const clientSecret = String(request.headers.get("X-Client-Secret") || body?.clientSecret || "");
  if (!userId || !clientSecret) {
    return { ok: false, status: 403, error: "Missing identity headers" };
  }
  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) return auth;
  return { ok: true, userId, identity: auth.identity || null };
}

function publicCatRow(row, { isMine = false, likedToday = false } = {}) {
  let equipped = { ...CAT_DEFAULT_EQUIPPED };
  try {
    const parsed = JSON.parse(row.equipped_json || "{}");
    const validated = validateCatEquipped(parsed);
    if (validated.ok) equipped = validated.equipped;
  } catch { /* fall back to defaults */ }
  return {
    catId: row.cat_id,
    nickname: catDisplayName(row.nickname),
    emoji: String(row.emoji || "").slice(0, 16),
    equipped,
    level: Number(row.level) || 1,
    likes: Number(row.likes_count) || 0,
    updatedAt: Number(row.updated_at) || 0,
    isMine,
    likedToday,
  };
}

// Removes a user's public cat and the likes it received (opt-out keeps the
// likes this user gave to others; account removal deletes those as well).
function catProfileRemovalStatements(db, userId) {
  return [
    db
      .prepare("DELETE FROM cat_likes WHERE target_cat_id IN (SELECT cat_id FROM cat_profiles WHERE user_id = ?)")
      .bind(userId),
    db.prepare("DELETE FROM cat_profiles WHERE user_id = ?").bind(userId),
  ];
}

function catAccountRemovalStatements(db, userId) {
  return [
    db
      .prepare(
        `UPDATE cat_profiles SET likes_count =
           (SELECT COUNT(*) FROM cat_likes WHERE target_cat_id = cat_profiles.cat_id AND liker_user_id != ?)
         WHERE cat_id IN (SELECT target_cat_id FROM cat_likes WHERE liker_user_id = ?)`
      )
      .bind(userId, userId),
    db.prepare("DELETE FROM cat_likes WHERE liker_user_id = ?").bind(userId),
    ...catProfileRemovalStatements(db, userId),
    db.prepare("DELETE FROM cat_rate_limit WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM cat_points WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM cat_state WHERE user_id = ?").bind(userId),
  ];
}

// After bulk identity cleanup: drop cat rows whose identity no longer exists.
function catOrphanRemovalStatements(db) {
  return [
    db.prepare("DELETE FROM cat_likes WHERE liker_user_id NOT IN (SELECT user_id FROM identities)"),
    db.prepare(
      `DELETE FROM cat_likes WHERE target_cat_id IN
         (SELECT cat_id FROM cat_profiles WHERE user_id NOT IN (SELECT user_id FROM identities))`
    ),
    db.prepare("DELETE FROM cat_profiles WHERE user_id NOT IN (SELECT user_id FROM identities)"),
    db.prepare("DELETE FROM cat_rate_limit WHERE user_id NOT IN (SELECT user_id FROM identities)"),
    db.prepare("DELETE FROM cat_points WHERE user_id NOT IN (SELECT user_id FROM identities)"),
    db.prepare("DELETE FROM cat_state WHERE user_id NOT IN (SELECT user_id FROM identities)"),
    db.prepare(
      "UPDATE cat_profiles SET likes_count = (SELECT COUNT(*) FROM cat_likes WHERE target_cat_id = cat_profiles.cat_id)"
    ),
  ];
}

const CAT_SELECT_SQL = `
  SELECT p.user_id, p.cat_id, i.name AS nickname, i.emoji AS emoji, p.equipped_json, p.level, p.likes_count, p.created_at, p.updated_at
  FROM cat_profiles p JOIN identities i ON i.user_id = p.user_id`;
const CAT_VISIBLE_SQL =
  "COALESCE(i.blocked, 0) = 0 AND p.user_id NOT IN (SELECT user_id FROM blocked_users)";

// ---- Dr. Cat points, visible and editable by the admin ----
// The balance lives on the user's device. The server keeps the last report and
// the running total of admin corrections, which each device applies once.
const CAT_MAX_POINTS = 10000000;
const CAT_POINTS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS cat_points (
  user_id TEXT PRIMARY KEY,
  points INTEGER NOT NULL DEFAULT 0,
  lifetime INTEGER NOT NULL DEFAULT 0,
  adjust_total INTEGER NOT NULL DEFAULT 0,
  applied_total INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
)`;
// The shop state shared by a user's devices (see cat-ledger.js).
const CAT_STATE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS cat_state (
  user_id TEXT PRIMARY KEY,
  state_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0
)`;
const HELP_TABLES_SQL = [
  `CREATE TABLE IF NOT EXISTS help_requests (
    request_id TEXT PRIMARY KEY,
    q_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    text TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    resolved_at INTEGER NOT NULL DEFAULT 0,
    UNIQUE (q_id, user_id)
  )`,
  "CREATE INDEX IF NOT EXISTS idx_help_requests_q_status ON help_requests(q_id, status, updated_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_help_requests_user ON help_requests(user_id, updated_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_help_requests_updated ON help_requests(updated_at DESC)",
  `CREATE TABLE IF NOT EXISTS help_follows (
    request_id TEXT NOT NULL,
    q_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (request_id, user_id)
  )`,
  "CREATE INDEX IF NOT EXISTS idx_help_follows_q_req ON help_follows(q_id, request_id)",
  "CREATE INDEX IF NOT EXISTS idx_help_follows_user ON help_follows(user_id, created_at DESC)",
  `CREATE TABLE IF NOT EXISTS help_notifications (
    notif_id TEXT PRIMARY KEY,
    recipient_user_id TEXT NOT NULL,
    q_id TEXT NOT NULL,
    request_id TEXT NOT NULL DEFAULT '',
    event_type TEXT NOT NULL,
    actor_user_id TEXT NOT NULL DEFAULT '',
    actor_name TEXT NOT NULL DEFAULT '',
    actor_emoji TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    read_at INTEGER NOT NULL DEFAULT 0
  )`,
  "CREATE INDEX IF NOT EXISTS idx_help_notif_recipient_read ON help_notifications(recipient_user_id, read_at, created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_help_notif_recipient_created ON help_notifications(recipient_user_id, created_at DESC)",
];
const helpTablesReady = new WeakSet();

// Created on demand so deploying the Worker never breaks even before the SQL migration runs.
async function ensureHelpTables(db) {
  if (!db || helpTablesReady.has(db)) return;
  for (const sql of HELP_TABLES_SQL) {
    await db.prepare(sql).run();
  }
  helpTablesReady.add(db);
}

function generateRandomId(prefix) {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${prefix}_${Date.now().toString(36)}_${hex}`;
}

async function fetchUserHelpState(db, userId) {
  if (!userId) return { owned: {}, followed: [], notifications: [], unreadCount: 0 };
  const [ownedRes, followedRes, notifsRes, unreadRes] = await Promise.all([
    db.prepare("SELECT q_id, request_id FROM help_requests WHERE user_id = ?").bind(userId).all(),
    db.prepare("SELECT request_id FROM help_follows WHERE user_id = ? ORDER BY created_at DESC").bind(userId).all(),
    db
      .prepare(
        `SELECT notif_id, q_id, request_id, event_type, actor_name, actor_emoji, created_at, read_at
         FROM help_notifications
         WHERE recipient_user_id = ?
         ORDER BY created_at DESC
         LIMIT 30`
      )
      .bind(userId)
      .all(),
    db
      .prepare("SELECT COUNT(*) AS cnt FROM help_notifications WHERE recipient_user_id = ? AND read_at = 0")
      .bind(userId)
      .first(),
  ]);
  const owned = {};
  for (const r of ownedRes.results || []) {
    owned[r.q_id] = r.request_id;
  }
  const followed = (followedRes.results || []).map((r) => r.request_id).filter(Boolean);
  const notifications = (notifsRes.results || []).map(helpNotificationFromRow);
  const unreadCount = Math.max(0, Number(unreadRes?.cnt) || 0);
  return { owned, followed, notifications, unreadCount };
}

async function getHelpRequestFollowerCount(db, requestId) {
  const row = await db
    .prepare("SELECT COUNT(*) AS cnt FROM help_follows WHERE request_id = ?")
    .bind(requestId)
    .first();
  return Math.max(0, Number(row?.cnt) || 0);
}

async function createHelpNotificationsForExplanation(
  db,
  { qId, eventType, actorUserId, actorName, actorEmoji, now = Date.now(), isEdit = false, prevNoteUpdatedAt = 0 }
) {
  if (!qId) return 0;
  const openReqsRes = await db
    .prepare("SELECT request_id, user_id, created_at FROM help_requests WHERE q_id = ? AND status = 'open'")
    .bind(qId)
    .all();
  let openReqs = openReqsRes.results || [];
  if (openReqs.length === 0) return 0;

  // Editing an existing note only notifies for help requests opened after the previous version.
  if (eventType === "note" && isEdit) {
    openReqs = openReqs.filter((r) => (Number(r.created_at) || 0) > prevNoteUpdatedAt);
    if (openReqs.length === 0) return 0;
  }

  const reqIds = openReqs.map((r) => r.request_id);
  const followsRes = await db
    .prepare(
      `SELECT request_id, user_id FROM help_follows
       WHERE request_id IN (SELECT value FROM json_each(?))`
    )
    .bind(JSON.stringify(reqIds))
    .all();

  const recipients = new Map(); // recipientUserId -> requestId
  for (const r of openReqs) {
    if (r.user_id && r.user_id !== actorUserId && !recipients.has(r.user_id)) {
      recipients.set(r.user_id, r.request_id);
    }
  }
  for (const f of followsRes.results || []) {
    if (f.user_id && f.user_id !== actorUserId && !recipients.has(f.user_id)) {
      recipients.set(f.user_id, f.request_id);
    }
  }
  if (recipients.size === 0) return 0;

  // Deduplicate rapid note edits by the same actor on the same question within 10 minutes.
  if (eventType === "note" && isEdit) {
    const cutoff = now - HELP_EDIT_DEDUP_WINDOW_MS;
    const recentRes = await db
      .prepare(
        `SELECT recipient_user_id FROM help_notifications
         WHERE q_id = ? AND event_type = 'note' AND actor_user_id = ? AND created_at >= ?`
      )
      .bind(qId, actorUserId || "", cutoff)
      .all();
    for (const r of recentRes.results || []) {
      recipients.delete(r.recipient_user_id);
    }
    if (recipients.size === 0) return 0;
  }

  const safeType = eventType === "reply" ? "reply" : "note";
  const safeName = String(actorName || "אנונימי").trim().slice(0, 60);
  const safeEmoji = String(actorEmoji || "💬").trim().slice(0, 16);
  const stmts = [];
  for (const [recipientUserId, requestId] of recipients.entries()) {
    const notifId = generateRandomId("hn");
    stmts.push(
      db
        .prepare(
          `INSERT INTO help_notifications
             (notif_id, recipient_user_id, q_id, request_id, event_type, actor_user_id, actor_name, actor_emoji, created_at, read_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
        )
        .bind(notifId, recipientUserId, qId, requestId, safeType, actorUserId || "", safeName, safeEmoji, now),
      db
        .prepare(
          `DELETE FROM help_notifications
           WHERE recipient_user_id = ? AND read_at > 0
             AND notif_id NOT IN (
               SELECT notif_id FROM help_notifications
               WHERE recipient_user_id = ?
               ORDER BY created_at DESC
               LIMIT ?
             )`
        )
        .bind(recipientUserId, recipientUserId, MAX_HELP_NOTIFICATIONS_PER_USER)
    );
  }
  const CHUNK_SIZE = 50;
  for (let idx = 0; idx < stmts.length; idx += CHUNK_SIZE) {
    await db.batch(stmts.slice(idx, idx + CHUNK_SIZE));
  }
  return recipients.size;
}

async function mergeGuestHelpDataIntoTarget(db, guestUserId, targetUserId, now = Date.now()) {
  const [guestReqsRes, targetReqsRes, guestFollowsRes, guestNotifsRes] = await Promise.all([
    db.prepare("SELECT request_id, q_id, text, status, created_at, updated_at, resolved_at FROM help_requests WHERE user_id = ?").bind(guestUserId).all(),
    db.prepare("SELECT request_id, q_id FROM help_requests WHERE user_id = ?").bind(targetUserId).all(),
    db.prepare("SELECT request_id, q_id, created_at FROM help_follows WHERE user_id = ?").bind(guestUserId).all(),
    db.prepare("SELECT notif_id, actor_user_id FROM help_notifications WHERE recipient_user_id = ?").bind(guestUserId).all(),
  ]);
  const targetByQId = new Map((targetReqsRes.results || []).map((r) => [r.q_id, r.request_id]));
  const targetOwnedReqIds = new Set(targetByQId.values());
  const stmts = [];
  let publicChanged = false;

  for (const gr of guestReqsRes.results || []) {
    if (!targetByQId.has(gr.q_id)) {
      stmts.push(
        db.prepare("UPDATE help_requests SET user_id = ? WHERE request_id = ?").bind(targetUserId, gr.request_id),
        db.prepare("DELETE FROM help_follows WHERE request_id = ? AND user_id = ?").bind(gr.request_id, targetUserId)
      );
      targetOwnedReqIds.add(gr.request_id);
      targetByQId.set(gr.q_id, gr.request_id);
    } else {
      stmts.push(
        db.prepare("DELETE FROM help_follows WHERE request_id = ?").bind(gr.request_id),
        db.prepare("DELETE FROM help_requests WHERE request_id = ?").bind(gr.request_id)
      );
    }
    publicChanged = true;
  }

  for (const gf of guestFollowsRes.results || []) {
    if (!targetOwnedReqIds.has(gf.request_id)) {
      stmts.push(
        db
          .prepare("INSERT OR IGNORE INTO help_follows (request_id, q_id, user_id, created_at) VALUES (?, ?, ?, ?)")
          .bind(gf.request_id, gf.q_id, targetUserId, Number(gf.created_at) || now)
      );
      publicChanged = true;
    }
    stmts.push(
      db.prepare("DELETE FROM help_follows WHERE request_id = ? AND user_id = ?").bind(gf.request_id, guestUserId)
    );
  }

  if ((guestNotifsRes.results || []).length > 0) {
    stmts.push(
      db.prepare("UPDATE help_notifications SET recipient_user_id = ? WHERE recipient_user_id = ? AND actor_user_id != ?").bind(targetUserId, guestUserId, targetUserId),
      db.prepare("DELETE FROM help_notifications WHERE recipient_user_id = ?").bind(guestUserId)
    );
  }

  if (stmts.length > 0) {
    const CHUNK_SIZE = 50;
    for (let idx = 0; idx < stmts.length; idx += CHUNK_SIZE) {
      await db.batch(stmts.slice(idx, idx + CHUNK_SIZE));
    }
  }
  return publicChanged;
}

async function handlePutHelpRequest(request, env, qId) {
  const safeQId = String(qId || "").trim();
  if (!safeQId || safeQId.length > 120) return errorResponse("Invalid qId", 400);
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const author = String(body.author || "").trim();
  const emoji = String(body.emoji || "💬").trim();
  const category = String(body.category || "").trim();
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret, {
    name: author,
    emoji,
    category,
  });
  if (!auth.ok) {
    if (auth.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: auth.error }, 409);
    }
    return authFailureResponse(auth);
  }

  const hasText = Object.prototype.hasOwnProperty.call(body, "text");
  const hasStatus = Object.prototype.hasOwnProperty.call(body, "status");
  if (hasText && typeof body.text !== "string") return errorResponse("Invalid text", 400);
  const trimmedText = hasText ? body.text.trim() : "";
  if (trimmedText.length > MAX_HELP_REQUEST_CHARS) {
    return errorResponse(`Help request text is too long (max ${MAX_HELP_REQUEST_CHARS} chars)`, 400);
  }
  if (hasStatus && !VALID_HELP_STATUSES.has(body.status)) {
    return errorResponse("Invalid status", 400);
  }

  const now = Date.now();
  const existing = await env.DB
    .prepare(`SELECT ${HELP_PUBLIC_COLUMNS}, user_id FROM help_requests WHERE q_id = ? AND user_id = ?`)
    .bind(safeQId, userId)
    .first();

  let row;
  if (existing) {
    const nextText = hasText ? trimmedText : (existing.text || "");
    const nextStatus = hasStatus ? body.status : (existing.status === "resolved" ? "resolved" : "open");
    const nextResolvedAt =
      nextStatus === "resolved"
        ? (existing.status === "resolved" && Number(existing.resolved_at) > 0 ? Number(existing.resolved_at) : now)
        : 0;
    await env.DB
      .prepare(
        `UPDATE help_requests
         SET text = ?, status = ?, updated_at = ?, resolved_at = ?
         WHERE request_id = ?`
      )
      .bind(nextText, nextStatus, now, nextResolvedAt, existing.request_id)
      .run();
    row = {
      request_id: existing.request_id,
      q_id: safeQId,
      text: nextText,
      status: nextStatus,
      created_at: Number(existing.created_at) || now,
      updated_at: now,
      resolved_at: nextResolvedAt,
    };
  } else {
    const requestId = generateRandomId("hr");
    const status = hasStatus ? body.status : "open";
    const resolvedAt = status === "resolved" ? now : 0;
    await env.DB
      .prepare(
        `INSERT INTO help_requests (request_id, q_id, user_id, text, status, created_at, updated_at, resolved_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(requestId, safeQId, userId, trimmedText, status, now, now, resolvedAt)
      .run();
    row = {
      request_id: requestId,
      q_id: safeQId,
      text: trimmedText,
      status,
      created_at: now,
      updated_at: now,
      resolved_at: resolvedAt,
    };
  }

  await bumpCommunityVersion(env.DB, helpChange(safeQId, row.request_id), now);
  const followerCount = await getHelpRequestFollowerCount(env.DB, row.request_id);
  return jsonResponse({
    ok: true,
    qId: safeQId,
    request: helpRequestPublicFromRow(row, followerCount),
  });
}

async function handleDeleteHelpRequest(request, env, qId) {
  const safeQId = String(qId || "").trim();
  if (!safeQId || safeQId.length > 120) return errorResponse("Invalid qId", 400);
  const body = await readJsonBody(request);
  if (body === null) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(body.clientSecret || request.headers.get("X-Client-Secret") || "");

  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) {
    if (auth.status === 404) return jsonResponse({ ok: true, deleted: false, requestId: null });
    return authFailureResponse(auth);
  }

  const existing = await env.DB
    .prepare("SELECT request_id FROM help_requests WHERE q_id = ? AND user_id = ?")
    .bind(safeQId, userId)
    .first();
  if (!existing) return jsonResponse({ ok: true, deleted: false, requestId: null });

  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM help_follows WHERE request_id = ?").bind(existing.request_id),
    env.DB.prepare("DELETE FROM help_requests WHERE request_id = ?").bind(existing.request_id),
  ]);
  await bumpCommunityVersion(env.DB, helpChange(safeQId, existing.request_id), now);
  return jsonResponse({ ok: true, deleted: true, requestId: existing.request_id });
}

async function handlePutHelpFollow(request, env, requestId) {
  const safeReqId = String(requestId || "").trim();
  if (!safeReqId || safeReqId.length > 120) return errorResponse("Invalid requestId", 400);
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || "").trim();
  const author = String(body.author || "").trim();
  const emoji = String(body.emoji || "💬").trim();
  const category = String(body.category || "").trim();
  const clientSecret = typeof body.clientSecret === "string" ? body.clientSecret : "";

  const auth = await verifyOrBindClientSecret(env.DB, userId, clientSecret, {
    name: author,
    emoji,
    category,
  });
  if (!auth.ok) {
    if (auth.conflict) {
      const takenNames = await getTakenNamesMap(env.DB);
      return jsonResponse({ ok: false, conflict: true, takenNames, error: auth.error }, 409);
    }
    return authFailureResponse(auth);
  }

  const target = await env.DB
    .prepare("SELECT request_id, q_id, user_id FROM help_requests WHERE request_id = ?")
    .bind(safeReqId)
    .first();
  if (!target) return errorResponse("בקשת העזרה לא נמצאה", 404);
  if (target.user_id === userId) {
    return errorResponse("לא ניתן לעקוב אחרי בקשת העזרה שלך", 400);
  }

  const now = Date.now();
  const insRes = await env.DB
    .prepare("INSERT OR IGNORE INTO help_follows (request_id, q_id, user_id, created_at) VALUES (?, ?, ?, ?)")
    .bind(safeReqId, target.q_id, userId, now)
    .run();
  if ((insRes?.meta?.changes ?? 0) > 0) {
    await bumpCommunityVersion(env.DB, helpChange(target.q_id, safeReqId), now);
  }
  const followerCount = await getHelpRequestFollowerCount(env.DB, safeReqId);
  return jsonResponse({ ok: true, requestId: safeReqId, qId: target.q_id, followerCount, followed: true });
}

async function handleDeleteHelpFollow(request, env, requestId) {
  const safeReqId = String(requestId || "").trim();
  if (!safeReqId || safeReqId.length > 120) return errorResponse("Invalid requestId", 400);
  const body = await readJsonBody(request);
  if (body === null) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(body.clientSecret || request.headers.get("X-Client-Secret") || "");

  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret);
  if (!auth.ok) {
    if (auth.status === 404) return jsonResponse({ ok: true, deleted: false, followed: false });
    return authFailureResponse(auth);
  }

  const target = await env.DB
    .prepare("SELECT q_id FROM help_requests WHERE request_id = ?")
    .bind(safeReqId)
    .first();
  const delRes = await env.DB
    .prepare("DELETE FROM help_follows WHERE request_id = ? AND user_id = ?")
    .bind(safeReqId, userId)
    .run();
  const deleted = (delRes?.meta?.changes ?? 0) > 0;
  if (deleted && target?.q_id) {
    await bumpCommunityVersion(env.DB, helpChange(target.q_id, safeReqId), Date.now());
  }
  const followerCount = target ? await getHelpRequestFollowerCount(env.DB, safeReqId) : 0;
  return jsonResponse({ ok: true, requestId: safeReqId, qId: target?.q_id || "", followerCount, deleted, followed: false });
}

async function handleGetHelpMe(request, env) {
  const url = new URL(request.url);
  let body = null;
  if (request.method.toUpperCase() === "POST") {
    body = await readJsonBody(request);
    if (!body) return errorResponse("Invalid JSON", 400);
  }
  const userId = String(body?.userId || request.headers.get("X-User-Id") || url.searchParams.get("userId") || "").trim();
  const clientSecret = String(body?.clientSecret || request.headers.get("X-Client-Secret") || "");
  if (!userId || !clientSecret) {
    return jsonResponse({ ok: true, helpMine: { owned: {}, followed: [], notifications: [], unreadCount: 0 } });
  }
  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret, { touchPresence: false });
  if (!auth.ok) {
    if (auth.status === 404) {
      return jsonResponse({ ok: true, helpMine: { owned: {}, followed: [], notifications: [], unreadCount: 0 } });
    }
    return authFailureResponse(auth);
  }
  const helpMine = await fetchUserHelpState(env.DB, userId);
  return jsonResponse({ ok: true, helpMine });
}

async function handleMarkHelpNotificationsRead(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);

  const userId = String(body.userId || request.headers.get("X-User-Id") || "").trim();
  const clientSecret = String(body.clientSecret || request.headers.get("X-Client-Secret") || "");
  const auth = await verifyExistingClientSecret(env.DB, userId, clientSecret, { touchPresence: false });
  if (!auth.ok) {
    if (auth.status === 404) return jsonResponse({ ok: true, unreadCount: 0 });
    return authFailureResponse(auth);
  }

  const now = Date.now();
  if (body.all === true) {
    await env.DB
      .prepare("UPDATE help_notifications SET read_at = ? WHERE recipient_user_id = ? AND read_at = 0")
      .bind(now, userId)
      .run();
  } else if (typeof body.notifId === "string" && body.notifId.trim()) {
    await env.DB
      .prepare("UPDATE help_notifications SET read_at = ? WHERE notif_id = ? AND recipient_user_id = ? AND read_at = 0")
      .bind(now, body.notifId.trim(), userId)
      .run();
  } else if (typeof body.qId === "string" && body.qId.trim()) {
    await env.DB
      .prepare("UPDATE help_notifications SET read_at = ? WHERE recipient_user_id = ? AND q_id = ? AND read_at = 0")
      .bind(now, userId, body.qId.trim())
      .run();
  } else {
    return errorResponse("Missing all, notifId, or qId", 400);
  }

  const unreadRes = await env.DB
    .prepare("SELECT COUNT(*) AS cnt FROM help_notifications WHERE recipient_user_id = ? AND read_at = 0")
    .bind(userId)
    .first();
  return jsonResponse({ ok: true, unreadCount: Math.max(0, Number(unreadRes?.cnt) || 0) });
}

async function handleAdminDeleteHelpRequest(env, requestId) {
  const safeReqId = String(requestId || "").trim();
  if (!safeReqId || safeReqId.length > 120) return errorResponse("Invalid requestId", 400);
  const existing = await env.DB
    .prepare("SELECT request_id, q_id FROM help_requests WHERE request_id = ?")
    .bind(safeReqId)
    .first();
  if (!existing) return jsonResponse({ ok: true, deleted: false, requestId: safeReqId });

  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM help_follows WHERE request_id = ?").bind(safeReqId),
    env.DB.prepare("DELETE FROM help_requests WHERE request_id = ?").bind(safeReqId),
  ]);
  await bumpCommunityVersion(env.DB, helpChange(existing.q_id, safeReqId), now);
  return jsonResponse({ ok: true, deleted: true, requestId: safeReqId, qId: existing.q_id });
}

const MAX_CAT_STATE_BYTES = 400 * 1024;
const catPointsReady = new WeakSet();

// Created on demand, so deploying needs no manual D1 migration step.
async function ensureCatPointsTable(db) {
  if (!db || catPointsReady.has(db)) return;
  await db.prepare(CAT_POINTS_TABLE_SQL).run();
  await db.prepare(CAT_STATE_TABLE_SQL).run();
  catPointsReady.add(db);
}

function validateCatPoints(raw) {
  return Number.isInteger(raw) && raw >= 0 && raw <= CAT_MAX_POINTS ? raw : null;
}

async function handlePutMyCatPoints(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);
  const auth = await authenticateCatRequest(request, env, body);
  if (!auth.ok) return authFailureResponse(auth);
  const saved = await saveCatPoints(env.DB, auth.userId, body);
  if (!saved.ok) return errorResponse("Invalid points", 400);
  return jsonResponse(saved);
}

async function saveCatPoints(db, userId, report) {
  const points = validateCatPoints(report.points);
  const lifetime = validateCatPoints(report.lifetime);
  const applied = Number.isInteger(report.applied) && Math.abs(report.applied) <= CAT_MAX_POINTS ? report.applied : null;
  if (points === null || lifetime === null || applied === null) return { ok: false };

  // Once devices share a state, a single device's balance is not the truth.
  if (await hasCatState(db, userId)) return { ok: true, adjustTotal: await catAdjustTotal(db, userId) };
  await writeCatPoints(db, userId, points, lifetime, applied);
  return { ok: true, adjustTotal: await catAdjustTotal(db, userId) };
}

async function hasCatState(db, userId) {
  return Boolean(await db.prepare("SELECT 1 AS found FROM cat_state WHERE user_id = ?").bind(userId).first());
}

async function catAdjustTotal(db, userId) {
  const row = await db
    .prepare("SELECT adjust_total FROM cat_points WHERE user_id = ?")
    .bind(userId)
    .first();
  return Number(row?.adjust_total) || 0;
}

// Unchanged values are not written again.
async function writeCatPoints(db, userId, points, lifetime, applied) {
  await db
    .prepare(
      `INSERT INTO cat_points (user_id, points, lifetime, adjust_total, applied_total, updated_at)
       VALUES (?, ?, ?, 0, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         points = excluded.points, lifetime = excluded.lifetime,
         applied_total = excluded.applied_total, updated_at = excluded.updated_at
       WHERE cat_points.points != excluded.points OR cat_points.lifetime != excluded.lifetime
         OR cat_points.applied_total != excluded.applied_total`
    )
    .bind(userId, points, lifetime, applied, Date.now())
    .run();
}

// Merges what a device sent into the user's shared state, then derives the
// admin's points row and the public cat from the result.
async function saveCatState(db, userId, input) {
  const incoming = catLedger.sanitize(input, { catalogBySlot: CAT_CATALOG_BY_SLOT });
  if (!incoming) return { ok: false, status: 400, error: "Invalid cat state" };
  const profile = await db
    .prepare("SELECT equipped_json, level, created_at FROM cat_profiles WHERE user_id = ?")
    .bind(userId)
    .first();

  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await db
      .prepare("SELECT state_json, version FROM cat_state WHERE user_id = ?")
      .bind(userId)
      .first();
    const shared = row ? parseJsonSafe(row.state_json, null) : null;
    const merged = catLedger.merge(shared, incoming);
    if (!shared && profile) {
      // A cat published before syncing: what it wears is owned.
      catLedger.addLegacyOutfit(merged, parseJsonSafe(profile.equipped_json, {}));
      if (merged.public.at === 0) merged.public = { on: true, at: 0 };
    }
    if (profile && Number(profile.created_at) < CAT_UNDRESSED_AT) catLedger.restoreOutfit(merged);

    const serialized = JSON.stringify(merged);
    if (serialized.length > MAX_CAT_STATE_BYTES) return { ok: false, status: 413, error: "Cat state too large" };
    if (!row || serialized !== row.state_json) {
      const write = row
        ? db.prepare(
            "UPDATE cat_state SET state_json = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?"
          ).bind(serialized, Date.now(), userId, row.version)
        : db.prepare(
            "INSERT INTO cat_state (user_id, state_json, version, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(user_id) DO NOTHING"
          ).bind(userId, serialized, Date.now());
      if ((await write.run()).meta.changes === 0) continue;
    }

    const adjustTotal = await catAdjustTotal(db, userId);
    const { points, lifetime } = catLedger.totals(merged, adjustTotal);
    await writeCatPoints(db, userId, points, lifetime, adjustTotal);
    await publishCat(db, userId, merged, lifetime, profile);
    return { ok: true, state: merged, adjustTotal };
  }
  return { ok: false, status: 503, error: "Cat state changed during save. Retry the request." };
}

async function publishCat(db, userId, state, lifetime, profile) {
  if (!state.public.on) {
    if (profile) {
      await db.batch(catProfileRemovalStatements(db, userId));
      updateLeaderboardCatInCache(userId, null);
    }
    return;
  }
  const equippedObj = catLedger.equippedIds(state);
  const equipped = JSON.stringify(equippedObj);
  const level = Math.min(100, catLedger.levelForLifetime(lifetime).level);
  if (profile && profile.equipped_json === equipped && Number(profile.level) === level) return;
  // Over the limit the public cat waits for a later sync; the state is saved.
  if (!(await checkCatWriteRate(db, userId))) return;
  await upsertCatProfile(db, userId, equipped, level, Date.now());
  updateLeaderboardCatInCache(userId, { level, equipped: equippedObj });
}

async function upsertCatProfile(db, userId, equippedJson, level, now) {
  const catId = await catPublicId(userId);
  await db
    .prepare(
      `INSERT INTO cat_profiles (user_id, cat_id, equipped_json, level, likes_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         equipped_json = excluded.equipped_json,
         level = excluded.level,
         updated_at = CASE
           WHEN cat_profiles.equipped_json = excluded.equipped_json AND cat_profiles.level = excluded.level
           THEN cat_profiles.updated_at ELSE excluded.updated_at END`
    )
    .bind(userId, catId, equippedJson, level, now, now)
    .run();
}

async function handlePutMyCatState(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);
  const auth = await authenticateCatRequest(request, env, body);
  if (!auth.ok) return authFailureResponse(auth);
  const saved = await saveCatState(env.DB, auth.userId, body.state);
  if (!saved.ok) return errorResponse(saved.error, saved.status);
  return jsonResponse(saved);
}

// Opting out from a client that does not share state yet.
async function hideSharedCat(db, userId) {
  const row = await db.prepare("SELECT state_json FROM cat_state WHERE user_id = ?").bind(userId).first();
  const state = row ? parseJsonSafe(row.state_json, null) : null;
  if (!state) return;
  state.public = { on: false, at: Date.now() };
  await db
    .prepare("UPDATE cat_state SET state_json = ?, version = version + 1, updated_at = ? WHERE user_id = ?")
    .bind(JSON.stringify(state), Date.now(), userId)
    .run();
}

async function handleAdminSetCatPoints(request, env, userId) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);
  const target = validateCatPoints(body.points);
  if (target === null) return errorResponse("Invalid points", 400);
  // The pending correction becomes exactly "target minus what was reported".
  const res = await env.DB
    .prepare("UPDATE cat_points SET adjust_total = applied_total + ? - points WHERE user_id = ?")
    .bind(target, userId)
    .run();
  if (!(res?.meta?.changes > 0)) return errorResponse("This user has not reported points yet", 404);
  return jsonResponse({ ok: true, userId, points: target });
}

async function handlePutMyCat(request, env) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);
  const auth = await authenticateCatRequest(request, env, body);
  if (!auth.ok) return authFailureResponse(auth);

  // Opt-out: delete the public profile entirely. Never rate limited.
  if (body.visible === false) {
    await hideSharedCat(env.DB, auth.userId);
    await env.DB.batch(catProfileRemovalStatements(env.DB, auth.userId));
    updateLeaderboardCatInCache(auth.userId, null);
    return jsonResponse({ ok: true, visible: false });
  }
  if (body.visible !== true) return errorResponse("visible must be true or false", 400);
  // An outfit sent by a client with old code must not replace the shared one.
  if (await hasCatState(env.DB, auth.userId)) return jsonResponse({ ok: true, visible: true });

  const validated = validateCatEquipped(body.equipped);
  if (!validated.ok) return errorResponse(validated.error, 400);
  const level = validateCatLevel(body.level);
  if (level === null) return errorResponse("Invalid level", 400);
  const locked = Object.values(validated.equipped).find((id) => (CAT_ITEM_MIN_LEVEL[id] || 1) > level);
  if (locked) return errorResponse(`Item ${locked} requires a higher level`, 400);

  const now = Date.now();
  if (!(await checkCatWriteRate(env.DB, auth.userId, now))) {
    return errorResponse("Too many cat updates, try again later", 429);
  }

  await upsertCatProfile(env.DB, auth.userId, JSON.stringify(validated.equipped), level, now);
  updateLeaderboardCatInCache(auth.userId, { level, equipped: validated.equipped });
  const row = await env.DB
    .prepare(`${CAT_SELECT_SQL} WHERE p.user_id = ?`)
    .bind(auth.userId)
    .first();
  return jsonResponse({
    ok: true,
    visible: true,
    wasDressed: Number(row.created_at) < CAT_UNDRESSED_AT,
    cat: publicCatRow(row, { isMine: true }),
  });
}

async function handleDeleteMyCat(request, env) {
  const auth = await authenticateCatRequest(request, env);
  if (!auth.ok) return authFailureResponse(auth);
  await hideSharedCat(env.DB, auth.userId);
  await env.DB.batch(catProfileRemovalStatements(env.DB, auth.userId));
  updateLeaderboardCatInCache(auth.userId, null);
  return jsonResponse({ ok: true, visible: false });
}

async function handleListCats(request, env, url) {
  let body = null;
  if (request.method.toUpperCase() === "POST") {
    body = await readJsonBody(request);
    if (!body) return errorResponse("Invalid JSON", 400);
  }
  const sortParam = body?.sort ?? url.searchParams.get("sort");
  const sort = ["recent", "level", "random"].includes(sortParam) ? sortParam : "recent";
  const query = String(body?.q ?? url.searchParams.get("q") ?? "").trim().slice(0, 40);
  const onlineParam = body?.online ?? url.searchParams.get("online");
  const onlineOnly = onlineParam === true || onlineParam === 1 || onlineParam === "1" || onlineParam === "true";
  const limit = Math.min(100, Math.max(1, Math.floor(Number(body?.limit ?? url.searchParams.get("limit"))) || 60));
  const offset = Math.min(
    CAT_MAX_LIST_OFFSET,
    Math.max(0, Math.floor(Number(body?.offset ?? url.searchParams.get("offset"))) || 0)
  );

  // Optional auth: only used to mark isMine / likedToday, never required.
  let viewerId = "";
  const headerUserId = String(request.headers.get("X-User-Id") || body?.userId || "").trim();
  const headerSecret = String(request.headers.get("X-Client-Secret") || body?.clientSecret || "");
  if (headerUserId && headerSecret) {
    const auth = await verifyExistingClientSecret(env.DB, headerUserId, headerSecret, {
      touchPresence: false,
    }).catch(() => null);
    if (auth?.ok) viewerId = headerUserId;
  }

  const orderBy =
    sort === "level" ? "p.level DESC, p.updated_at DESC, p.cat_id"
    : sort === "random" ? "RANDOM()"
    : "p.updated_at DESC, p.cat_id";
  const onlineClause = onlineOnly
    ? (viewerId ? " AND (i.last_seen_at >= ? OR p.user_id = ?)" : " AND i.last_seen_at >= ?")
    : "";
  // instr, not LIKE: D1 limits LIKE patterns to 50 bytes (about 24 Hebrew letters).
  const search = query ? " AND instr(lower(i.name), lower(?)) > 0" : "";
  const bindings = [];
  if (onlineOnly) {
    bindings.push(Date.now() - ONLINE_WINDOW_MS);
    if (viewerId) bindings.push(viewerId);
  }
  if (query) bindings.push(query);
  bindings.push(limit + 1, offset);
  // One extra row tells the client whether another page exists.
  const stmt = env.DB.prepare(
    `${CAT_SELECT_SQL} WHERE ${CAT_VISIBLE_SQL}${onlineClause}${search} ORDER BY ${orderBy} LIMIT ? OFFSET ?`
  );
  const { results } = await stmt.bind(...bindings).all();
  const hasMore = (results || []).length > limit;
  const rows = (results || []).slice(0, limit);

  let likedToday = new Set();
  if (viewerId && rows.length) {
    const day = getUtcDayKey();
    const { results: likeRows } = await env.DB
      .prepare("SELECT target_cat_id FROM cat_likes WHERE liker_user_id = ? AND day = ?")
      .bind(viewerId, day)
      .all();
    likedToday = new Set((likeRows || []).map((r) => r.target_cat_id));
  }

  return jsonResponse({
    ok: true,
    sort,
    hasMore,
    onlineOnly,
    ...(onlineOnly ? { windowMs: ONLINE_WINDOW_MS } : {}),
    cats: rows.map((row) =>
      publicCatRow(row, {
        isMine: Boolean(viewerId) && row.user_id === viewerId,
        likedToday: likedToday.has(row.cat_id),
      })
    ),
  });
}

async function handleLikeCat(request, env, catId) {
  const body = await readJsonBody(request);
  if (!body) return errorResponse("Invalid JSON", 400);
  const auth = await authenticateCatRequest(request, env, body);
  if (!auth.ok) return authFailureResponse(auth);
  const target = await env.DB
    .prepare(`${CAT_SELECT_SQL} WHERE p.cat_id = ? AND ${CAT_VISIBLE_SQL}`)
    .bind(catId)
    .first();
  if (!target) return errorResponse("Cat not found", 404);
  if (target.user_id === auth.userId) return errorResponse("Cannot like your own cat", 400);

  const day = getUtcDayKey();
  const { results: todayLikes } = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM cat_likes WHERE liker_user_id = ? AND day = ?")
    .bind(auth.userId, day)
    .all();
  if (Number(todayLikes?.[0]?.n || 0) >= CAT_LIKE_LIMIT_PER_DAY) {
    return errorResponse("Daily like limit reached", 429);
  }

  // Insert and recount in one batch so likes_count cannot drift from cat_likes.
  const [insert] = await env.DB.batch([
    env.DB
      .prepare(
        `INSERT OR IGNORE INTO cat_likes (liker_user_id, target_cat_id, day, created_at)
         VALUES (?, ?, ?, ?)`
      )
      .bind(auth.userId, catId, day, Date.now()),
    env.DB
      .prepare(
        "UPDATE cat_profiles SET likes_count = (SELECT COUNT(*) FROM cat_likes WHERE target_cat_id = ?) WHERE cat_id = ?"
      )
      .bind(catId, catId),
  ]);
  const added = (insert?.meta?.changes ?? 0) > 0;
  const row = await env.DB
    .prepare("SELECT likes_count FROM cat_profiles WHERE cat_id = ?")
    .bind(catId)
    .first();
  return jsonResponse({
    ok: true,
    catId,
    likedToday: true,
    alreadyLiked: !added,
    likes: Number(row?.likes_count) || 0,
  });
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      recordTelemetry("", 204, { preflight: true });
      ctx?.waitUntil?.(flushTelemetry(env.DB, false));
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();
    const rawDb = env.DB;
    const trackedEnv = rawDb ? { ...env, DB: wrapTrackedDb(rawDb) } : env;

    const finalize = (response) => {
      recordTelemetry(path, response?.status || 200);
      const flushPromise = flushTelemetry(rawDb, false);
      if (ctx && typeof ctx.waitUntil === "function") {
        ctx.waitUntil(flushPromise);
      }
      return response;
    };

    try {
      await ensureCatPointsTable(rawDb).catch(() => {});
      await ensureHelpTables(rawDb).catch(() => {});

      if (method === "GET" && path === "/api/health") {
        return finalize(
          jsonResponse({
            ok: true,
            workerVersion: WORKER_VERSION,
            schemaVersion: WORKER_SCHEMA_VERSION,
            serverTime: Date.now(),
          })
        );
      }

      if (method === "GET" && path === "/api/bootstrap") {
        return finalize(await handleBootstrap(trackedEnv, request));
      }

      if ((method === "GET" || method === "POST") && path === "/api/poll") {
        return finalize(await handlePoll(request, trackedEnv));
      }

      if (method === "GET" && path === "/api/online") {
        return finalize(await handleOnlineUsers(trackedEnv));
      }

      if (method === "GET" && path === "/api/leaderboard") {
        const sortParam = url.searchParams.get("sort") === "notes" ? "notes" : "answers";
        return finalize(await handleLeaderboard(trackedEnv, sortParam));
      }

      if (method === "POST" && path === "/api/identities/ping") {
        return finalize(await handleIdentityPing(request, trackedEnv));
      }

      if (method === "GET" && path === "/api/identities/taken") {
        return finalize(await handleGetTakenNames(trackedEnv));
      }

      if (method === "POST" && path === "/api/identities/change-name") {
        return finalize(await handleIdentityChangeName(request, trackedEnv));
      }

      if (method === "POST" && path === "/api/feedback") {
        return finalize(await handlePostFeedback(request, trackedEnv));
      }

      if (path === "/api/progress") {
        if (method === "GET") return finalize(await handleGetProgress(request, trackedEnv));
        if (method === "PUT" || method === "POST") return finalize(await handlePutProgress(request, trackedEnv));
      }

      if (method === "POST" && path === "/api/sync/register-code") {
        return finalize(await handleSyncRegisterCode(request, trackedEnv));
      }
      if (method === "POST" && path === "/api/sync/rotate-code") {
        return finalize(await handleSyncRotateCode(request, trackedEnv));
      }
      if (method === "POST" && path === "/api/sync/revoke-other-devices") {
        return finalize(await handleSyncRevokeOtherDevices(request, trackedEnv));
      }
      if (method === "POST" && path === "/api/sync/preview") {
        return finalize(await handleSyncPreview(request, trackedEnv));
      }
      if (method === "POST" && path === "/api/sync/link") {
        return finalize(await handleSyncLink(request, trackedEnv));
      }

      if (method === "POST" && path === "/api/note-images") {
        return finalize(await handleUploadNoteImage(request, trackedEnv, ctx));
      }

      const noteImageGetMatch = path.match(/^\/api\/note-images\/([^/]+)$/);
      if (noteImageGetMatch && method === "GET") {
        const imageId = decodeURIComponent(noteImageGetMatch[1]);
        return finalize(await handleGetNoteImage(request, trackedEnv, ctx, imageId));
      }

      const announcementMediaGetMatch = path.match(/^\/api\/announcement-media\/([^/]+)$/);
      if (announcementMediaGetMatch && method === "GET") {
        const filename = decodeURIComponent(announcementMediaGetMatch[1]);
        return finalize(await handleGetAnnouncementMedia(request, trackedEnv, ctx, filename));
      }

      const noteMatch = path.match(/^\/api\/notes\/([^/]+)$/);
      if (noteMatch) {
        const qId = decodeURIComponent(noteMatch[1]);
        if (method === "PUT") return finalize(await handlePutNote(request, trackedEnv, qId));
        if (method === "DELETE") return finalize(await handleDeleteNote(request, trackedEnv, qId));
      }

      const noteReplyCreateMatch = path.match(/^\/api\/note-replies\/([^/]+)\/([^/]+)$/);
      if (noteReplyCreateMatch && method === "POST") {
        const qId = decodeURIComponent(noteReplyCreateMatch[1]);
        const noteUserId = decodeURIComponent(noteReplyCreateMatch[2]);
        return finalize(await handleCreateNoteReply(request, trackedEnv, qId, noteUserId));
      }

      const noteReplyItemMatch = path.match(/^\/api\/note-replies\/([^/]+)$/);
      if (noteReplyItemMatch) {
        const replyId = decodeURIComponent(noteReplyItemMatch[1]);
        if (method === "PUT") return finalize(await handlePutNoteReply(request, trackedEnv, replyId));
        if (method === "DELETE") return finalize(await handleDeleteNoteReply(request, trackedEnv, replyId));
      }

      const problemMatch = path.match(/^\/api\/problems\/([^/]+)$/);
      if (problemMatch) {
        const qId = decodeURIComponent(problemMatch[1]);
        if (method === "PUT") return finalize(await handlePutProblem(request, trackedEnv, qId));
        if (method === "DELETE") return finalize(await handleDeleteProblem(request, trackedEnv, qId));
      }

      const problemFlagMatch = path.match(/^\/api\/problem-flags\/([^/]+)\/([^/]+)$/);
      if (problemFlagMatch) {
        const qId = decodeURIComponent(problemFlagMatch[1]);
        const problemUserId = decodeURIComponent(problemFlagMatch[2]);
        if (method === "PUT") return finalize(await handlePutProblemFlag(request, trackedEnv, qId, problemUserId));
        if (method === "DELETE") return finalize(await handleDeleteProblemFlag(request, trackedEnv, qId, problemUserId));
      }

      const helpRequestMatch = path.match(/^\/api\/help-requests\/([^/]+)$/);
      if (helpRequestMatch) {
        const qId = decodeURIComponent(helpRequestMatch[1]);
        if (method === "PUT") return finalize(await handlePutHelpRequest(request, trackedEnv, qId));
        if (method === "DELETE") return finalize(await handleDeleteHelpRequest(request, trackedEnv, qId));
      }

      const helpFollowMatch = path.match(/^\/api\/help-follows\/([^/]+)$/);
      if (helpFollowMatch) {
        const requestId = decodeURIComponent(helpFollowMatch[1]);
        if (method === "PUT") return finalize(await handlePutHelpFollow(request, trackedEnv, requestId));
        if (method === "DELETE") return finalize(await handleDeleteHelpFollow(request, trackedEnv, requestId));
      }

      if ((method === "GET" || method === "POST") && path === "/api/help/me") {
        return finalize(await handleGetHelpMe(request, trackedEnv));
      }

      if (method === "POST" && path === "/api/help/notifications/read") {
        return finalize(await handleMarkHelpNotificationsRead(request, trackedEnv));
      }

      if (method === "GET" && path === "/api/custom-questions/public") {
        return finalize(await handlePublicCustomQuestions(request, trackedEnv));
      }

      if (method === "POST" && path === "/api/custom-questions/submit") {
        return finalize(await handleSubmitCustomQuestions(request, trackedEnv));
      }

      if (method === "GET" && path === "/api/custom-questions/mine") {
        return finalize(await handleGetMyCustomQuestions(request, trackedEnv));
      }

      const ownCustomQMatch = path.match(/^\/api\/custom-questions\/([^/]+)$/);
      if (ownCustomQMatch && method === "DELETE") {
        const qId = decodeURIComponent(ownCustomQMatch[1]);
        return finalize(await handleDeleteOwnPendingCustomQuestion(request, trackedEnv, qId));
      }

      if (method === "PUT" && path === "/api/cats/points") {
        return finalize(await handlePutMyCatPoints(request, trackedEnv));
      }
      if ((method === "PUT" || method === "POST") && path === "/api/cats/state") {
        return finalize(await handlePutMyCatState(request, trackedEnv));
      }
      if (method === "PUT" && path === "/api/cats/me") {
        return finalize(await handlePutMyCat(request, trackedEnv));
      }
      if (method === "DELETE" && path === "/api/cats/me") {
        return finalize(await handleDeleteMyCat(request, trackedEnv));
      }
      if (method === "GET" && path === "/api/cats") {
        return finalize(await handleListCats(request, trackedEnv, url));
      }
      if (method === "POST" && path === "/api/cats/list") {
        return finalize(await handleListCats(request, trackedEnv, url));
      }
      const catLikeMatch = path.match(/^\/api\/cats\/([^/]+)\/like$/);
      if (catLikeMatch && method === "POST") {
        return finalize(await handleLikeCat(request, trackedEnv, decodeURIComponent(catLikeMatch[1])));
      }

      if (method === "POST" && path === "/api/admin/login") {
        return finalize(await handleAdminLogin(request, trackedEnv));
      }

      // Custom questions moderation (accessible to both Admin and Supervisor)
      if (method === "GET" && path === "/api/admin/custom-questions") {
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) return finalize(authFailureResponse(actorAuth));
        return finalize(await handleAdminListCustomQuestions(request, trackedEnv));
      }

      if (method === "POST" && path === "/api/admin/custom-questions/bulk-action") {
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) return finalize(authFailureResponse(actorAuth));
        return finalize(await handleAdminBulkCustomQuestions(request, trackedEnv, actorAuth));
      }

      const adminCustomQMatch = path.match(/^\/api\/admin\/custom-questions\/([^/]+)$/);
      if (adminCustomQMatch && (method === "PUT" || method === "DELETE")) {
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) return finalize(authFailureResponse(actorAuth));
        const qId = decodeURIComponent(adminCustomQMatch[1]);
        if (method === "PUT") {
          return finalize(await handleAdminUpdateCustomQuestion(request, trackedEnv, qId, actorAuth));
        }
        return finalize(await handleAdminDeleteCustomQuestion(trackedEnv, qId));
      }

      // Question overrides & community moderation can be performed by either full Admin OR designated Supervisor ('מפקח')
      const adminOverrideMatch = path.match(/^\/api\/admin\/overrides\/([^/]+)$/);
      if (adminOverrideMatch && (method === "PUT" || method === "DELETE")) {
        const qId = decodeURIComponent(adminOverrideMatch[1]);
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) {
          return finalize(authFailureResponse(actorAuth));
        }
        if (method === "PUT") {
          return finalize(await handleAdminPutOverride(request, trackedEnv, qId, actorAuth));
        }
        const delRes = await trackedEnv.DB.prepare("DELETE FROM question_overrides WHERE q_id = ?").bind(qId).run();
        if ((delRes?.meta?.changes ?? 1) > 0) {
          await bumpCommunityVersion(trackedEnv.DB, overrideChange(qId));
        }
        return finalize(jsonResponse({ ok: true, reset: qId }));
      }

      const adminNoteMatch = path.match(/^\/api\/admin\/notes\/([^/]+)\/([^/]+)$/);
      if (adminNoteMatch && method === "DELETE") {
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) {
          return finalize(authFailureResponse(actorAuth));
        }
        const qId = decodeURIComponent(adminNoteMatch[1]);
        const userId = decodeURIComponent(adminNoteMatch[2]);
        const existingAdminNote = await trackedEnv.DB
          .prepare("SELECT text, images_json FROM community_notes WHERE q_id = ? AND user_id = ?")
          .bind(qId, userId)
          .first();
        const existingAdminImages = parseNoteImagesJson(existingAdminNote?.images_json);
        const wasCounted = noteRowCountsForLeaderboard(existingAdminNote);
        const now = Date.now();
        const [delRes, delRepliesRes] = await trackedEnv.DB.batch([
          trackedEnv.DB.prepare("DELETE FROM community_notes WHERE q_id = ? AND user_id = ?").bind(qId, userId),
          trackedEnv.DB.prepare("DELETE FROM note_replies WHERE q_id = ? AND note_user_id = ?").bind(qId, userId),
        ]);
        if (existingAdminImages.length > 0) {
          await deleteNoteImagesByIds(trackedEnv, existingAdminImages.map((img) => img.id), request.url);
        }
        if ((delRes?.meta?.changes ?? 0) > 0 || (delRepliesRes?.meta?.changes ?? 0) > 0) {
          await bumpCommunityVersion(trackedEnv.DB, noteChange(qId, userId), now);
          await syncDeletionToUserProgress(trackedEnv.DB, userId, qId, "note", now);
          if ((delRes?.meta?.changes ?? 0) > 0 && wasCounted) {
            adjustLeaderboardNotesInCache(userId, -1, null, now);
          }
        }
        return finalize(jsonResponse({ ok: true, qId, userId }));
      }

      const adminNoteReplyMatch = path.match(/^\/api\/admin\/note-replies\/([^/]+)$/);
      if (adminNoteReplyMatch && method === "DELETE") {
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) {
          return finalize(authFailureResponse(actorAuth));
        }
        const replyId = decodeURIComponent(adminNoteReplyMatch[1]);
        const existing = await trackedEnv.DB
          .prepare("SELECT reply_id, q_id, note_user_id FROM note_replies WHERE reply_id = ?")
          .bind(replyId)
          .first();
        let deletedIds = [];
        if (existing) {
          deletedIds = await collectDescendantReplyIds(trackedEnv.DB, existing.q_id, existing.note_user_id, replyId);
          const stmts = deletedIds.map((id) =>
            trackedEnv.DB.prepare("DELETE FROM note_replies WHERE reply_id = ?").bind(id)
          );
          for (let idx = 0; idx < stmts.length; idx += 50) {
            await trackedEnv.DB.batch(stmts.slice(idx, idx + 50));
          }
          await bumpCommunityVersion(trackedEnv.DB, noteChange(existing.q_id, existing.note_user_id));
        }
        return finalize(jsonResponse({ ok: true, replyId, deletedIds }));
      }

      const adminProblemMatch = path.match(/^\/api\/admin\/problems\/([^/]+)\/([^/]+)$/);
      if (adminProblemMatch && method === "DELETE") {
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) {
          return finalize(authFailureResponse(actorAuth));
        }
        const qId = decodeURIComponent(adminProblemMatch[1]);
        const userId = decodeURIComponent(adminProblemMatch[2]);
        const now = Date.now();
        const [delRes, delFlagsRes] = await trackedEnv.DB.batch([
          trackedEnv.DB.prepare("DELETE FROM community_problems WHERE q_id = ? AND user_id = ?").bind(qId, userId),
          trackedEnv.DB.prepare("DELETE FROM problem_flags WHERE q_id = ? AND problem_user_id = ?").bind(qId, userId),
        ]);
        if ((delRes?.meta?.changes ?? 0) > 0 || (delFlagsRes?.meta?.changes ?? 0) > 0) {
          await bumpCommunityVersion(trackedEnv.DB, problemChange(qId, userId), now);
          await syncDeletionToUserProgress(trackedEnv.DB, userId, qId, "problem", now);
        }
        return finalize(jsonResponse({ ok: true, qId, userId }));
      }

      const adminProblemFlagsMatch = path.match(/^\/api\/admin\/problem-flags\/([^/]+)\/([^/]+)$/);
      if (adminProblemFlagsMatch && method === "DELETE") {
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) {
          return finalize(authFailureResponse(actorAuth));
        }
        const qId = decodeURIComponent(adminProblemFlagsMatch[1]);
        const problemUserId = decodeURIComponent(adminProblemFlagsMatch[2]);
        const now = Date.now();
        const delRes = await trackedEnv.DB
          .prepare("DELETE FROM problem_flags WHERE q_id = ? AND problem_user_id = ?")
          .bind(qId, problemUserId)
          .run();
        if ((delRes?.meta?.changes ?? 0) > 0) {
          await bumpCommunityVersion(trackedEnv.DB, problemChange(qId, problemUserId), now);
        }
        return finalize(jsonResponse({ ok: true, qId, problemUserId }));
      }

      const adminDrHatulMatch = path.match(/^\/api\/admin\/dr-hatul-note\/([^/]+)$/);
      if (adminDrHatulMatch && method === "PUT") {
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) {
          return finalize(authFailureResponse(actorAuth));
        }
        const qId = decodeURIComponent(adminDrHatulMatch[1]);
        return finalize(await handleAdminPutDrHatulNote(request, trackedEnv, qId));
      }

      const adminHelpReqMatch = path.match(/^\/api\/admin\/help-requests\/([^/]+)$/);
      if (adminHelpReqMatch && method === "DELETE") {
        const actorAuth = await verifyAdminOrSupervisor(request, trackedEnv);
        if (!actorAuth.ok) {
          return finalize(authFailureResponse(actorAuth));
        }
        const requestId = decodeURIComponent(adminHelpReqMatch[1]);
        return finalize(await handleAdminDeleteHelpRequest(trackedEnv, requestId));
      }

      // All other /api/admin/* endpoints require valid Bearer HMAC token
      if (path.startsWith("/api/admin/")) {
        const auth = await verifyAdminToken(request, trackedEnv);
        if (!auth.valid) {
          return finalize(errorResponse(auth.error, auth.status));
        }

        if (method === "GET" && path === "/api/admin/verify") {
          return finalize(await handleAdminVerify(request, trackedEnv, auth));
        }

        if (method === "POST" && path === "/api/admin/logout") {
          return finalize(await handleAdminLogout(trackedEnv, auth));
        }

        const adminSessionRevokeMatch = path.match(/^\/api\/admin\/sessions\/([^/]+)\/revoke$/);
        if (adminSessionRevokeMatch && method === "POST") {
          const sessionId = decodeURIComponent(adminSessionRevokeMatch[1]);
          return finalize(await handleAdminRevokeSession(trackedEnv, sessionId));
        }

        if (method === "GET" && path === "/api/admin/users") {
          return finalize(await handleAdminUsers(trackedEnv, auth.sessionId));
        }

        if (method === "POST" && path === "/api/admin/users/cleanup-unused") {
          return finalize(await handleAdminCleanupUnusedUsers(request, trackedEnv));
        }

        const adminCatPointsMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/cat-points$/);
        if (adminCatPointsMatch && method === "POST") {
          const userId = decodeURIComponent(adminCatPointsMatch[1]);
          return finalize(await handleAdminSetCatPoints(request, trackedEnv, userId));
        }

        const adminUserRoleMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/role$/);
        if (adminUserRoleMatch && method === "POST") {
          const userId = decodeURIComponent(adminUserRoleMatch[1]);
          return finalize(await handleAdminSetUserRole(request, trackedEnv, userId));
        }

        if (method === "POST" && path === "/api/admin/identities/pool") {
          return finalize(await handleAdminAddPoolName(request, trackedEnv));
        }

        const adminPoolDeleteMatch = path.match(/^\/api\/admin\/identities\/pool\/([^/]+)$/);
        if (adminPoolDeleteMatch && method === "DELETE") {
          const poolName = decodeURIComponent(adminPoolDeleteMatch[1]);
          return finalize(await handleAdminDeletePoolName(trackedEnv, poolName));
        }

        if (method === "GET" && path === "/api/admin/metrics") {
          return finalize(await handleAdminMetrics(request, trackedEnv, rawDb));
        }

        if (method === "GET" && path === "/api/admin/versions") {
          return finalize(await handleAdminVersions(request, trackedEnv));
        }

        if (method === "POST" && path === "/api/admin/versions") {
          return finalize(await handleAdminCreateVersionRelease(request, trackedEnv));
        }

        const adminVersionMatch = path.match(/^\/api\/admin\/versions\/([^/]+)$/);
        if (adminVersionMatch && method === "DELETE") {
          const releaseId = decodeURIComponent(adminVersionMatch[1]);
          return finalize(await handleAdminDeleteVersionRelease(trackedEnv, releaseId));
        }

        if (method === "GET" && path === "/api/admin/feedback") {
          return finalize(await handleAdminFeedback(trackedEnv));
        }

        if (method === "GET" && path === "/api/admin/announcement") {
          return finalize(await handleAdminGetAnnouncement(trackedEnv));
        }

        if ((method === "PUT" || method === "POST") && path === "/api/admin/announcement") {
          return finalize(await handleAdminSetAnnouncement(request, trackedEnv, auth));
        }

        if (method === "POST" && path === "/api/admin/announcement-media") {
          return finalize(await handleUploadAnnouncementMedia(request, trackedEnv));
        }

        if (method === "DELETE" && path === "/api/admin/announcement") {
          return finalize(await handleAdminClearAnnouncement(request, trackedEnv));
        }

        const adminFeedbackMatch = path.match(/^\/api\/admin\/feedback\/([^/]+)$/);
        if (adminFeedbackMatch && method === "DELETE") {
          const feedbackId = decodeURIComponent(adminFeedbackMatch[1]);
          await trackedEnv.DB.prepare("DELETE FROM user_feedback WHERE feedback_id = ?").bind(feedbackId).run();
          return finalize(jsonResponse({ ok: true, deletedId: feedbackId }));
        }

        const adminUserBlockMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/block$/);
        if (adminUserBlockMatch && method === "POST") {
          const userId = decodeURIComponent(adminUserBlockMatch[1]);
          return finalize(await handleAdminBlockUser(request, trackedEnv, userId));
        }

        const adminUserUnblockMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/unblock$/);
        if (adminUserUnblockMatch && method === "POST") {
          const userId = decodeURIComponent(adminUserUnblockMatch[1]);
          return finalize(await handleAdminUnblockUser(trackedEnv, userId));
        }

        const adminUserMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
        if (adminUserMatch) {
          const userId = decodeURIComponent(adminUserMatch[1]);
          if (method === "PUT") {
            return finalize(await handleAdminRenameUser(request, trackedEnv, userId));
          }
          if (method === "DELETE") {
            const now = Date.now();
            const userHelpReqs = await trackedEnv.DB
              .prepare("SELECT request_id, q_id FROM help_requests WHERE user_id = ?")
              .bind(userId)
              .all()
              .catch(() => ({ results: [] }));
            const delRes = await trackedEnv.DB.batch([
              trackedEnv.DB.prepare("DELETE FROM identities WHERE user_id = ?").bind(userId),
              trackedEnv.DB.prepare("DELETE FROM user_device_secrets WHERE user_id = ?").bind(userId),
              trackedEnv.DB.prepare("DELETE FROM user_progress WHERE user_id = ?").bind(userId),
              trackedEnv.DB.prepare("DELETE FROM blocked_users WHERE user_id = ?").bind(userId),
              trackedEnv.DB.prepare("UPDATE admin_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at = 0").bind(now, userId),
              trackedEnv.DB.prepare("DELETE FROM help_follows WHERE user_id = ? OR request_id IN (SELECT request_id FROM help_requests WHERE user_id = ?)").bind(userId, userId),
              trackedEnv.DB.prepare("DELETE FROM help_requests WHERE user_id = ?").bind(userId),
              trackedEnv.DB.prepare("DELETE FROM help_notifications WHERE recipient_user_id = ?").bind(userId),
              ...catAccountRemovalStatements(trackedEnv.DB, userId),
            ]);
            const helpChanged =
              (userHelpReqs.results || []).length > 0 ||
              (delRes[5]?.meta?.changes ?? 0) > 0 ||
              (delRes[6]?.meta?.changes ?? 0) > 0;
            if (helpChanged) {
              await bumpCommunityVersion(trackedEnv.DB, null, now);
            }
            invalidateLeaderboardCache();
            invalidateBlockedUsersCache();
            invalidateOnlineUsersCache();
            invalidateTakenNamesCache();
            return finalize(jsonResponse({ ok: true, releasedUserId: userId }));
          }
        }

        if (method === "POST" && path === "/api/admin/import-legacy") {
          return finalize(await handleAdminImportLegacy(request, trackedEnv));
        }
      }

      return finalize(errorResponse("Not found", 404));
    } catch (err) {
      return finalize(errorResponse(err?.message || "Internal server error", 500));
    }
  },
};

export {
  adjustLeaderboardNotesInCache,
  buildCommunityDelta,
  bumpCommunityVersion,
  wrapTrackedDb,
  fetchLeaderboardBaseEntries,
  handleLeaderboard,
  invalidateLeaderboardCache,
  mergeProgressPayloads,
  normalizeSyncCode,
  persistProgress,
  validateCatEquipped,
  validateCatLevel,
  catDisplayName,
  CAT_CATALOG_BY_SLOT,
  CAT_ITEM_MIN_LEVEL,
  handlePutMyCat,
  handlePutMyCatPoints,
  handlePutMyCatState,
  handleAdminSetCatPoints,
  handleAdminUsers,
  handleDeleteMyCat,
  handleListCats,
  handleLikeCat,
  handleAdminBlockUser,
  handleAdminCleanupUnusedUsers,
};
