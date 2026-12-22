# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Technion medical students (the creator's cohort and close study group) preparing for Cluster 2 (מקבץ 2) integrative medicine exams, practicing across desktop/laptop and mobile devices via GitHub Pages.
- **Creator local workflow:** The maintainer rebuilds question data locally (scripts such as `build_exam_app.py` / `server.py` are intentionally not in this repo; see `.gitignore`) and manages community content through the in-app admin panel backed by the Cloudflare Worker.

## Product Purpose

Provide an interactive, zero-friction past-exam practice, simulation, and peer-annotation web app for Cluster 2. Success means fast active recall, realistic timed exam simulation, systematic drilling of mistakes and weak pockets, frictionless sharing of peer clinical pearls, and clear exam readiness visibility across subjects and years.

## Positioning

Unlike static past-exam PDF booklets or isolated personal flashcard decks, this app combines full-bank filtering, timed exam simulation, mistake-driven drill loops, clinical image zoom/pan, instant anonymous peer notes, cross-device sync, and an AI study chat (Dr. Hatul) in a single web app requiring zero login.

## Operating Context

- **Primary deployment:** Static client on GitHub Pages (`TP4441/MIKBATZ2_SHAIT`), configured with `robots.txt` (`Disallow: /`) and `<meta name="robots" content="noindex, nofollow">` to stay unindexed. This is not access control; anyone with the link can enter.
- **Backend:** Cloudflare Worker `mikbatz2-api` (`worker/src/index.js`) with a D1 database (`mikbatz2-db`, binding `DB`) for identities, sync, community notes, moderation and telemetry, and an R2 bucket (`mikbatz2-note-images`, binding `NOTE_IMAGES`) for note images. The client default API base is `https://mikbatz2-api.mikbatz1-tal.workers.dev`.
- **Client state & backup:** Attempts, flags, personal notes, theme preference, and anonymous identity persist in browser `localStorage` (keys prefixed `med_exam_cluster2_`), with JSON export/import and a sync code for transfer between devices.
- **Shared community notes:** Stored in D1 via the Worker, cached locally in the browser, using device-locked anonymous identities (emoji + name). Note images are stored in R2 and served from a public base URL.
- **AI chat:** Dr. Hatul supports hybrid MedGemma + Gemini, Gemini-only (user-supplied API key stored only in the user's browser), local Ollama, and NotebookLM routed by subject (hematology, infectious diseases, hepatology, gastroenterology, pathology).

## Capabilities and Constraints

- **Home dashboard (`בית`):** The entry view: resume where you left off (or the open simulation), entries to practice/simulation/drill, per-subject readiness, last 7 days and streak, community summary and Dr. Cat. Rank, level, points and shop live here rather than on study screens.
- **Study modes:** Practice (`תרגול`), Exam Simulation (`סימולציית מבחן` — full past exam or custom timed simulation with question map HUD), Mistake Drill (`תיקון טעויות`), Flashcards (`כרטיסיות`), and Analytics (`אנליטיקה` — KPIs, per-subject accuracy/progress, and year×subject readiness matrix).
- **Practice & review tooling:** Free-text search across stems/options/notes; multi-axis filtering (exam/year, subject and sub-topic via `Cluster-2-Topics.json`, attempt/flag/note status); question and distractor shuffling; distractor strike-out; appeal indicators (`⚖️ שאלת ערעור`); clinical images from `images/` with pan-and-zoom lightbox; spoiler-safe collapsible notes drawer; custom questions (`תרגוליישן`); drawboard, export and QR sharing.
- **Hard constraints:**
  - Zero-friction access: no accounts, passwords, or authentication gates for students. Admin/supervisor actions are the exception and require the Worker admin flow.
  - Static client: must work on GitHub Pages with no build step; all dynamic state goes through the Cloudflare Worker or `localStorage`.
  - Search privacy: keep `noindex, nofollow` and the unindexed posture, without presenting it as privacy or access control.
  - Bilingual RTL/LTR integrity: Hebrew RTL primary UI with clean LTR rendering for English/Latin medical terms, abbreviations, and lab values.

## Brand Commitments

- **Product identity:** `מבחני עבר – מקבץ 2` (`תרגול מבחני עבר – מקבץ 2 🩺`), liver brand mark, purple light/dark themes.
- **Voice & tone:** Lighthearted, friendly, peer-to-peer student tone (playful anonymous identities, Dr. Hatul, emojis) paired with high medical and clinical precision in questions, feedback, and study notes.

## Evidence on Hand

- `questions_data.js`: the Cluster 2 question bank loaded by the site (exact question/exam counts to be stated only after a verified count from the data).
- `Cluster-2-Topics.json`: sub-topic taxonomy (`"cluster": 2`) mapped to question IDs; `Cluster-2-Recall-Groups.json`: recall groups.
- `images/`: clinical figures referenced by questions (files spanning 2015–2026).
- `worker/schema.sql` and `worker/migrations/` (up to `0014_override_topic.sql`): D1 schema and its evolution.
- **Absences:** No external marketing testimonials or third-party benchmarks; live community notes reside in D1 rather than in git; the local data-build scripts are not in the repo.

## Product Principles

1. **Zero-friction start:** Open the link and solve immediately — no registration, setup wizard, or login wall.
2. **Mistake-first mastery:** Surface wrong answers, unsure flags, and weak year×subject pockets so study effort targets what moves exam readiness.
3. **Desktop speed, mobile comfort:** Support rapid keyboard-only practice on desktop while remaining effortless and thumb-friendly on phones and tablets.
4. **Clinical precision without visual fatigue:** Keep clinical images crisp and zoomable, medical terms exact, and late-night dark-mode study comfortable.
5. **Peer pearls without spoilers:** Share classmate explanations right on each question while keeping notes tucked away until needed.

## Accessibility & Inclusion

- **Bilingual medical text:** Full Hebrew RTL structure supporting embedded English/Latin clinical terminology, drug names, and numeric lab values without bidirectional scrambling.
- **Keyboard-first workflow:** Complete practice navigation and flagging via keyboard (`1–5`/`א–ה`, `Shift+1–5`, `←`/`→`, `Space`/`Enter`, `S`/`F`, `N`, `R`, `Esc`).
- **Visual comfort:** Light and Dark purple themes for long or late-night study sessions, plus pan/zoom lightbox inspection for dense ECGs and diagnostic images.
