# Architecture — MIKBATZ2_SHAIT

Hebrew RTL past-exam practice app for medical Cluster 2. Static client on
GitHub Pages, Cloudflare Worker + D1 + R2 backend. No build step: plain
scripts loaded in order by index.html, each module an IIFE exposing
`window.ExamX` and `module.exports` (so node:test can require it).

## Client modules (load order in index.html)

| File | Role |
| --- | --- |
| questions_data.js | Generated question bank (`window.EXAM_DATA`), ~1MB, do not hand-edit |
| qr.js | Vendored QR rendering (lazy-loaded) |
| drawboard.js | Scratch/drawing board (lazy-loaded) |
| export.js | Export questions/notes (Obsidian/JSON, lazy-loaded) |
| lazy-loader.js | On-intent/idle loader for heavy modules (issue #6) |
| dialog-controls.js | Shared dialog open/close behavior |
| recall-groups.js | Recall-group index (`window.ExamRecallGroups`) |
| topics.js | Topic taxonomy index (`window.ExamTopics`) |
| custom-questions.js | User-contributed questions |
| medgemma-skills.js / medgemma-chat.js | Dr. Hatul AI chat (lazy-loaded, admins only) |
| shared-constants.js | Constants shared with the Worker (`window.ExamSharedConstants`) |
| app.js | Main app: state, practice, simulation, drill, flashcards, analytics, notes, admin |
| quotes-ticker.js | Quotes ticker (lazy-loaded on idle) |
| styles.css | All styling, light/dark themes via CSS variables |
| index.html | All screens/dialogs markup + script load order |

## State and data flow

- Browser `localStorage`: progress, flags, personal notes, theme, identity,
  device id, community caches, admin token (keys at top of app.js).
- Cloud sync: 12-char sync code (shared alphabet/regex) maps a device to a
  progress blob in D1 via the Worker; session state persists across reload.
- Community: notes/replies/problems/overrides/custom questions served by the
  Worker from D1, cached client-side; note images in R2 (public URLs).
- Presence/leaderboard/announcements: Worker endpoints with in-isolate caches.
- AI chat: client calls Ollama locally and/or Gemini/NotebookLM with a
  user-supplied key stored in the browser; not proxied by the Worker.

## Worker (worker/src/index.js, single file ~6,900 lines)

Auth/admin sessions, sync, community CRUD + moderation, presence,
leaderboard, telemetry/quotas, note-image upload to R2. Schema in
worker/schema.sql + worker/migrations/. Config: wrangler.toml (root) —
keep a single source of truth; secrets via `wrangler secret`, never in git.

## Shared constants contract

`shared-constants.js` (client) and the top of `worker/src/index.js` must
agree on: sync alphabet/regex, problem type ids.
Enforced by `tests/shared-constants.test.cjs`. Change both sides in one PR.

## Module boundaries (target)

- Pure logic modules: no DOM, no localStorage, require-able in node:test.
- UI modules: render + events only; receive state, emit callbacks.
- app.js shrinks to composition: load state, wire modules, route modes.
- Worker: routes -> handlers -> db helpers; validation shared with client.

## Staged split roadmap (one PR per stage, behavior-preserving)

0. Done in step 1: shared constants + sync test, lint/format/typecheck
   report-only, this document.
1. Characterization tests for practice + simulation scoring/timer before
   touching them; extract pure scoring/filter logic to `exam-logic.js`.
2. Extract state + persistence (`state.js`): storage keys, load/save,
   migrations; app.js consumes it. Guardrail: export/import round-trip test.
3. Extract sync client (`sync-client.js`): API base resolution, sync code,
   push/pull, conflict handling. Guardrail: sync race tests stay green.
4. Extract notes/community UI, then analytics rendering, then admin panel —
   largest DOM surfaces last, one per PR, screenshots before/after.
5. Worker split: `worker/src/{auth,sync,community,admin,telemetry}.js`
   with a thin router in index.js; replace copied constants with a real
   import of the shared file only after a Wrangler bundle check in the copy.
6. CSS split by component (`styles/*.css` linked in order) only after the
   matching JS extraction; HTML partials only if a build step is adopted.
7. Root cleanup last: move docs/scripts/data, update Pages paths and cache
   versions in the same PR, verify every asset URL still resolves.

Guardrails for every stage: no behavior change in extraction PRs; keep the
IIFE + window.ExamX + module.exports pattern until a bundler decision is
made explicitly; bump cache versions for every touched script; run the
full node:test suite; manual smoke: load, answer, simulate, reload, sync.
