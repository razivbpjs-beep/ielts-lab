# IELTS Lab

A free, static IELTS practice site: study notes for every module, checked
exercises with explanations, a 40-question mock test and spaced-repetition
flashcards. No accounts, no server, no build step – just open it in a browser.

## What's inside

- **Five modules** – Listening, Reading, Writing, Speaking and Grammar & vocabulary,
  each with format notes, question types and strategies.
- **16 checked exercises**, each on its own page, plus a **timed 40-question
  Reading mock test** with a band estimate.
- **Instant feedback** – correct/wrong marking, explanations and a score summary.
- **Saved progress** – answers, last score and essay drafts are kept in the
  browser; the home page shows your history.
- **Spaced repetition** – an academic-vocabulary deck with Again / Hard / Good / Easy.

## Quick start

Open `index.html` in your browser (double-click works – no server needed).

Optional local server:

```bash
python -m http.server 8000
# then visit http://localhost:8000
```

## Project structure

```
ielts-lab/
├── index.html                   Home – modules, study plan, scoring, progress panel
├── exercises.html               Library of every exercise
├── listening.html               Listening notes + exercise index
├── listening-exercise-1..3.html  One page per exercise
├── reading.html                 Reading notes + exercise index
├── reading-exercise-1..4.html
├── mock-test.html               40-question timed Reading mock
├── writing.html                 Writing notes, visuals, band models
├── writing-exercise-1..2.html
├── speaking.html                Speaking notes, timer, cue cards
├── speaking-exercise-1.html
├── grammar.html                 Grammar notes, word lists, flashcards
├── grammar-exercise-1..5.html
├── 404.html
├── favicon.svg
├── PLAN.md                      Phased improvement roadmap
├── css/
│   └── styles.css               One shared stylesheet
├── js/
│   ├── storage.js               Safe localStorage wrapper
│   └── main.js                  Navigation, checking, audio, timer, SRS, persistence
└── scripts/
    ├── check.js                 Static audit (markup, links, answers, a11y, contrast)
    └── regression.js            Browser interaction tests (headless Chromium)
```

## Saved progress

Everything is stored locally with a `ieltslab:` prefix:

| Key | Contents |
|-----|----------|
| `ieltslab:exercise:<page>:<n>` | Answers, last score, total and date for one exercise |
| `ieltslab:draft:<page>:<n>` | Essay drafts from the word counter |
| `ieltslab:srs:grammar` | Flashcard ease, interval and next-review date per word |

Each exercise has a **Reset progress** button. Clearing your browser's site data
also removes everything – there is no account or backup.

## Testing

```bash
node scripts/check.js       # static audit
node scripts/regression.js  # browser interaction tests
```

- `check.js` verifies: JS parses, HTML tags are balanced, no duplicate IDs, local
  links and anchors resolve, no unused CSS classes, heading order, every answer
  key is reachable from its options and has an explanation, every form field is
  labelled, informative SVGs have `aria-label`, and text colours meet WCAG AA.
- `regression.js` opens each page in headless Edge/Chrome (Chromium required) and
  asserts real interactions – menu, tabs, answer checking, persistence, reset,
  timer, audio controls, cue cards, spaced repetition and the full 40-question
  mock. It exits non-zero if anything fails.

## Browser support

Modern browsers. The only advanced CSS feature is `:has()` (used to highlight
chosen answers), which needs Chrome/Edge 105+, Safari 15.4+ or Firefox 121+.
Audio playback uses the browser's built-in speech synthesis.

## Tech notes

- Plain HTML, CSS and JavaScript – no frameworks, no dependencies, no build.
- Progressive enhancement: every page still reads fine with JavaScript disabled;
  checking answers and saving progress need it.
- The site is designed to work from `file://` as well as from a web server.

## Roadmap

See [`PLAN.md`](PLAN.md). Phases 0–2 are complete; Phase 3 (writing rubric,
speaking recorder, timer sounds) is next.

---

IELTS is a trademark of its respective owners. This is an independent study
project and is not affiliated with the IELTS partners.
