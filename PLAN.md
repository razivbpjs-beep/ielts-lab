# IELTS Lab – Improvement Plan (phased)

A roadmap for turning the current exercise site into a fuller practice lab.
Each phase is independently useful: finish one, use it, then decide whether to
continue.

**Guiding rules**
- Keep it a static site: HTML + CSS + vanilla JS, no build step, no accounts.
- Everything must still work with JavaScript disabled (progressive enhancement).
- One shared stylesheet and one shared script; content lives in the pages.
- No business features (pricing, login, billing, newsletters).

---

## Phase overview

| Phase | Theme | Main outcome | Effort |
|-------|-------|--------------|--------|
| 0 | Clean up & foundation | One tidy project, valid pages, no dead code | Small |
| 1 | Practice depth | More exercises per module + a full mock test | Large |
| 2 | Persistence | Progress saved in the browser (localStorage) | Medium |
| 3 | Feedback & interaction | Writing rubric, speaking recorder, timer sounds | Medium |
| 4 | Polish & delivery | Accessibility pass, dark mode, print, offline PWA | Medium |

Recommended order: **0 → 1 → 2 → 3 → 4**.
Phase 1 adds the most learning value; Phase 2 makes practice repeatable.

**Status (18 Dec 2026):** Phases 0–2 are complete. Phase 3 is next.

---

## Phase 0 – Clean up & foundation

**Goal:** a solid base before adding features.

**Tasks**
- [x] Decide the single home project: keep `ielts-lab/`; `engnova/` has been
      deleted.
- [x] Add `404.html`.
- [x] Add Open Graph + Twitter meta tags to every page (`og:title`,
      `og:description`, `theme-color`). `og:image` and `og:url` are deferred to
      Phase 4, since they need a final domain and a social preview image.
- [x] Add a skip-to-content link and `id="main"` on each `<main>`.
- [x] Remove unused CSS classes left over from earlier versions.
- [x] Run every page through the W3C HTML validator and fix errors.
- [x] Add a tiny check script: `node scripts/check.js` (JS parses, tags
      balanced, no duplicate ids, links resolve, no unused CSS).
- [x] Replace the inline favicon data URI with `favicon.svg`.

**Done when:** all pages validate, no dead code, one clear project folder.
*(Complete: all pages validate, the check script passes, and only `ielts-lab/` remains.)*

---

## Phase 1 – Practice depth

**Goal:** enough exercises that a learner can practise each skill repeatedly.

**1.1 More exercise sets**
- [x] Listening: Part 2 map labelling + Part 4 note completion
      (“Practice set 2” on the Listening page).
- [x] Listening: Part 1 form completion (2nd set) + Part 3 matching with
      3 speakers (“Practice set 3”).
- [x] Reading: drills for True/False/Not Given, matching headings and
      summary completion (“Question-type drills”).
- [x] Reading: matching information drill + a General Training notice section.
- [x] Writing: one prompt for each of the five essay types, plus a
      thesis-planning exercise.
- [x] Speaking: question bank per Part + “good vs weak answer” comparison.

**1.2 Full mock test**
- [x] `mock-test.html`: timed 40-question reading set (3 passages, mixed types).
- [x] Countdown timer with warning in the last 5 minutes.
- [x] Auto-score + band conversion at the end.
- [x] Review: each question is marked, with the correct answer and explanation.
- [ ] Add a second mock set (Listening) later.

*(The mock is linked from the Reading module and the Exercises library.)*

**1.1b Page-per-exercise restructure**
- [x] Every checked exercise moved to its own page (`*-exercise-*.html`), with
      the module pages kept as study notes + exercise indexes.
- [x] `exercises.html`: a library of all 16 exercises grouped by module, with
      question counts and question types.

**1.3 Writing visuals & models**
- [x] Draw Task 1 visuals with inline SVG: line graph, bar chart, pie
      chart, process diagram and a map pair.
- [x] Add band-6 vs band-8 model answers side by side with annotations
      (Task 1 full answers, Task 2 introductions and conclusions).

**1.4 Grammar & vocabulary module**
- [x] `grammar.html`: tenses, articles, prepositions and conditionals,
      each with a checked 5-question quiz.
- [x] Academic word list grouped by five topics, with collocations, plus a
      collocation quiz. Linked from the navigation and the home page.

**Done when:** every module has at least 3 checked exercises, and one full mock
test is playable end to end.

---

## Phase 2 – Persistence

**Goal:** practice that remembers where you left off – without an account.

**Tasks**
- [x] Small `storage.js` helper: `get(key, fallback)` / `set(key, value)` with
      try/catch for private browsing (falls back to in-memory).
- [x] Save each exercise's last score and completion date; shown under the
      exercise (“Last: 7 / 8 · 1 Dec 2026”).
- [x] Remember in-progress answers so a reload restores them (plus essay
      drafts saved as you type).
- [x] “Reset progress” button on each exercise.
- [x] Home page: a progress panel (exercises attempted, best score, recent
      results).
- [x] Spaced repetition (again / hard / good / easy, next-review date per
      word) added to `grammar.html` as the flashcard deck.

**Done when:** scores and answers survive a page reload, and the home page
shows real progress.
*(All covered by `scripts/regression.js`, including restore, save, reset and SRS.)*

---

## Phase 3 – Feedback & interaction

**Goal:** better feedback on the two productive skills.

**Tasks**
- [ ] Writing self-assessment rubric: tick band-descriptor statements per
      criterion (TR, CC, LR, GRA) → estimated band + weakest-criterion hint.
- [ ] Speaking recorder with `MediaRecorder`: record, play back, keep the last
      recording in memory for the session.
- [ ] Timer upgrades: beep at the end, distinct tone for the 30-second warning,
      automatic switch from 1-minute prep to 2-minute talk.
- [ ] Essay planner: template fields (position, 2 ideas, examples) that you can
      print or copy.
- [ ] Part 2 "next question" follow-ups after each cue card.

**Done when:** a learner can write an essay, score it against the rubric, and
record a speaking answer in the same session.

---

## Phase 4 – Polish & delivery

**Goal:** make it pleasant, accessible and dependable everywhere.

**Tasks**
- [x] Accessibility pass: arrow-key navigation for tabs, focus-visible styles,
      correct labels and a WCAG AA contrast check – all verified by
      `scripts/check.js`.
- [ ] Dark mode via `prefers-color-scheme` plus a manual toggle.
- [ ] Print stylesheet for notes, tables and band descriptors.
- [ ] PWA: `manifest.webmanifest` + service worker for offline use.
- [ ] Favicon set and social preview image.
- [ ] Responsive tables turn into stacked cards on small screens.
- [ ] Cross-browser check (Chrome, Edge, Firefox, Safari) and a final
      `node --check` + validator run.

**Done when:** works offline, passes the accessibility checks and prints cleanly.

---

## Out of scope (on purpose)

- Accounts, login, payments or any sales features.
- Server-side AI marking – feedback stays rule-based and self-assessed.
- Frameworks or build tools – plain HTML/CSS/JS keeps it portable.

---

## Suggestions for each phase review

At the end of a phase, ask:
1. Is every accepted criterion met?
2. What felt frustrating while using it?
3. Should the next phase start, or should this one be extended first?
