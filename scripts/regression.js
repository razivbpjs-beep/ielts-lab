#!/usr/bin/env node
/**
 * IELTS Lab – browser regression tests.
 *
 * Usage:  node scripts/regression.js
 *
 * Loads each page in headless Chromium (Edge/Chrome), simulates real
 * interactions (clicks, typing, submitting) and asserts the expected result.
 * A speech-synthesis stub is injected before js/main.js, so audio controls can
 * be tested without sound.
 *
 * Exits with code 1 if any assertion fails.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const BROWSERS = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];
const browser = BROWSERS.find((p) => fs.existsSync(p));
if (!browser) {
  console.error("No Chromium browser found – install Edge or Chrome.");
  process.exit(1);
}

/* Injected before js/main.js: error capture + a speech-synthesis stub. */
const STUB = `<script>
  try { window.localStorage.clear(); } catch (e) {}
  window.__errors = [];
  window.addEventListener("error", function (e) { window.__errors.push(e.message); });
  window.__spoken = [];
  window.__canceled = 0;
  window.__holdSpeech = false;
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: {
      speaking: false,
      cancel: function () { this.speaking = false; window.__canceled += 1; },
      speak: function (u) {
        this.speaking = true;
        window.__spoken.push(u.text);
        if (window.__holdSpeech) return;
        var self = this;
        setTimeout(function () { self.speaking = false; if (u.onend) u.onend(); }, 0);
      },
      pause: function () {},
      resume: function () {}
    }
  });
</script>`;

/* Seeded storage for tests that need existing saved data (runs before main.js). */
const preloads = {
  "index.html": `
    try {
      localStorage.setItem("ieltslab:exercise:reading.html:0", JSON.stringify({ answers: {}, score: 7, total: 8, date: "2026-12-01T10:00:00.000Z" }));
    } catch (e) {}
  `,
  "reading-exercise-1.html": `
    try {
      var page = location.pathname.split("/").pop();
      localStorage.setItem("ieltslab:exercise:" + page + ":0", JSON.stringify({ answers: { r1: "FALSE" }, score: null, total: null, date: null }));
    } catch (e) {}
  `,
};

/* One suite of assertions per page. Runs in the browser, inside an async IIFE. */
const suites = {
  "index.html": `
    const toggle = document.querySelector(".nav-toggle");
    const links = document.getElementById("nav-links");
    assert("skip-link target #main exists", !!document.getElementById("main"));
    toggle.click();
    assert("menu opens with aria state", links.classList.contains("is-open") && toggle.getAttribute("aria-expanded") === "true" && toggle.getAttribute("aria-label") === "Close menu");
    toggle.click();
    assert("menu closes", !links.classList.contains("is-open") && toggle.getAttribute("aria-expanded") === "false");
    assert("progress panel reads saved scores", document.querySelector("[data-progress-content]").textContent.indexOf("7 / 8") !== -1);
  `,

  "writing.html": `
    const academic = document.getElementById("panel-academic");
    const general = document.getElementById("panel-general");
    const academicTab = document.getElementById("tab-academic");
    const generalTab = document.getElementById("tab-general");
    assert("academic tab selected by default", academicTab.getAttribute("aria-selected") === "true" && !academic.hidden && general.hidden);
    generalTab.click();
    assert("clicking a tab switches panels", generalTab.getAttribute("aria-selected") === "true" && !general.hidden && academic.hidden);
    generalTab.focus();
    generalTab.closest('[role="tablist"]').dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    assert("arrow keys move between tabs", academicTab.getAttribute("aria-selected") === "true" && !academic.hidden && general.hidden);

    const ta = document.querySelector("[data-word-input]");
    ta.value = "one two three four";
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    assert("word counter counts 4 words", document.querySelector("[data-word-count]").textContent === "4");
    const draftKey = "ieltslab:draft:" + location.pathname.split("/").pop() + ":0";
    assert("essay draft is saved", JSON.parse(localStorage.getItem(draftKey) || '""') === "one two three four");
  `,

  "writing-exercise-1.html": `
    const quiz = document.querySelector("[data-check]");
    const q1 = quiz.querySelectorAll(".q")[0];
    const sel = q1.querySelector("select");
    sel.value = "discussion";
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    quiz.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    assert("quiz marks a correct answer", q1.classList.contains("is-correct"));
    assert("quiz shows the result", !quiz.querySelector("[data-result]").hidden);
    sel.value = "opinion";
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    assert("editing a checked answer clears its marking", !q1.classList.contains("is-correct"));
    assert("editing a checked answer hides the old score", quiz.querySelector("[data-result]").hidden);
  `,

  "reading-exercise-1.html": `
    const form = document.querySelector("[data-check]");
    const qs = form.querySelectorAll(".q");
    assert("saved answer is restored on load", qs[0].querySelector('input[value="FALSE"]').checked);
    qs[1].querySelector('input[value="FALSE"]').checked = true;
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    assert("score counts only correct answers", form.querySelector("[data-result-score]").textContent === "1 / 8");
    assert("correct question is marked", qs[0].classList.contains("is-correct"));
    assert("wrong question is marked", qs[1].classList.contains("is-wrong"));
    assert("blank question has no explanation", qs[2].querySelector(".explain").hidden === true);
    assert("blank questions are reported", form.querySelector("[data-result-text]").textContent.includes("6 left blank"));
    const key = "ieltslab:exercise:" + location.pathname.split("/").pop() + ":0";
    const saved = JSON.parse(localStorage.getItem(key) || "{}");
    assert("score is saved after checking", saved.score === 1 && saved.total === 8);
    assert("saved-score label appears", form.querySelector("[data-saved]").textContent.indexOf("1 / 8") !== -1);
    form.querySelector('button[type="reset"]').click();
    await wait(50);
    assert("reset clears the result", form.querySelector("[data-result]").hidden && !qs[0].classList.contains("is-correct"));
    form.querySelector("[data-clear-progress]").click();
    await wait(50);
    assert("reset progress clears storage", localStorage.getItem(key) === null);
    assert("reset progress clears the form", !qs[0].querySelector('input[value="FALSE"]').checked);
  `,

  "speaking.html": `
    const timer = document.querySelector("[data-timer]");
    const display = timer.querySelector("[data-timer-display]");
    const start = timer.querySelector("[data-timer-start]");
    const reset = timer.querySelector("[data-timer-reset]");
    const preset = timer.querySelector('[data-preset-seconds="60"]');
    preset.click();
    assert("preset sets 1:00", display.textContent === "1:00");
    assert("preset is highlighted", preset.classList.contains("is-active"));
    start.click();
    await wait(1100);
    assert("timer counts down", display.textContent === "0:59");
    assert("button shows Pause", start.textContent === "Pause");
    start.click();
    assert("pause shows Resume", start.textContent === "Resume");
    reset.click();
    assert("reset restores 1:00", display.textContent === "1:00" && start.textContent === "Start");

    const cueTitle = document.querySelector("[data-cue-title]");
    const before = cueTitle.textContent;
    document.querySelector("[data-cue-next]").click();
    assert("new cue card differs from the shown one", cueTitle.textContent !== before);

    window.__holdSpeech = true;
    const speakBtn = document.querySelector("[data-speak]");
    const original = speakBtn.textContent;
    speakBtn.click();
    assert("audio starts and shows Stop", speakBtn.textContent.indexOf("Stop") !== -1 && window.__spoken.length > 0);
    const canceledBefore = window.__canceled;
    speakBtn.click();
    assert("second click stops audio", speakBtn.textContent === original && window.__canceled > canceledBefore);
    window.__holdSpeech = false;
  `,

  "listening-exercise-1.html": `
    const toggle = document.querySelector("[data-toggle]");
    const t = document.getElementById(toggle.dataset.toggle);
    toggle.click();
    assert("transcript shows", !t.hidden && toggle.textContent === "Hide transcript" && toggle.getAttribute("aria-expanded") === "true");
    toggle.click();
    assert("transcript hides", t.hidden && toggle.textContent === "Show transcript");

    window.__holdSpeech = true;
    const speakBtn = document.querySelector("[data-speak]");
    const original = speakBtn.textContent;
    speakBtn.click();
    assert("audio starts", speakBtn.textContent.indexOf("Stop") !== -1);
    speakBtn.click();
    assert("audio stops", speakBtn.textContent === original);
    window.__holdSpeech = false;
  `,

  "listening-exercise-2.html": `
    const form = document.querySelector("[data-check]");
    const first = form.querySelector(".q");
    const mapSelect = first.querySelector("select");
    mapSelect.value = "E";
    mapSelect.dispatchEvent(new Event("change", { bubbles: true }));
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    assert("map-labelling set scores 1/10", form.querySelector("[data-result-score]").textContent === "1 / 10");
  `,

  "mock-test.html": `
    const form = document.getElementById("mock-form");
    const bar = document.querySelector("[data-countdown]");
    const display = bar.querySelector("[data-countdown-display]");
    const startBtn = bar.querySelector("[data-countdown-start]");
    const resetBtn = bar.querySelector("[data-countdown-reset]");
    startBtn.click();
    await wait(1100);
    assert("countdown ticks", display.textContent === "59:59");
    startBtn.click();
    assert("countdown pause shows Resume", startBtn.textContent === "Resume");
    resetBtn.click();
    assert("countdown resets to 60:00", display.textContent === "60:00");

    const qs = Array.from(form.querySelectorAll(".q"));
    let filled = 0;
    qs.forEach((q) => {
      const accepted = q.dataset.answer.split("|")[0].toLowerCase();
      const radio = Array.from(q.querySelectorAll('input[type="radio"]')).find((r) => r.value.toLowerCase() === accepted);
      const field = q.querySelector('input[type="text"], select');
      if (radio) {
        radio.checked = true;
        radio.dispatchEvent(new Event("change", { bubbles: true }));
        filled += 1;
      } else if (field) {
        if (field.tagName === "SELECT") {
          const opt = Array.from(field.options).find((o) => o.value.toLowerCase() === accepted);
          if (opt) { field.value = opt.value; field.dispatchEvent(new Event("change", { bubbles: true })); filled += 1; }
        } else {
          field.value = accepted;
          field.dispatchEvent(new Event("input", { bubbles: true }));
          filled += 1;
        }
      }
    });
    assert("all 40 answers could be filled", qs.length === 40 && filled === 40);
    assert("answered counter tracks progress", document.querySelector("[data-answered]").textContent === "40 / 40 answered");
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    assert("mock scores 40/40", form.querySelector("[data-result-score]").textContent === "40 / 40");
    assert("mock estimates band 9.0", form.querySelector("[data-result-text]").textContent.indexOf("9.0") !== -1);
  `,

  "grammar.html": `
    const srs = document.querySelector("[data-srs]");
    const wordEl = srs.querySelector("[data-srs-word]");
    const meaning = srs.querySelector("[data-srs-meaning]");
    const firstWord = wordEl.textContent;
    srs.querySelector("[data-srs-show]").click();
    assert("SRS reveals the meaning", !meaning.hidden && meaning.textContent.length > 0);
    srs.querySelector("[data-srs-good]").click();
    const srsState = JSON.parse(localStorage.getItem("ieltslab:srs:grammar") || "{}");
    assert("SRS saves the grade", Boolean(srsState[firstWord]) && srsState[firstWord].due > Date.now());
    assert("SRS moves to the next card", wordEl.textContent !== firstWord);
  `,

  "grammar-exercise-1.html": `
    const form = document.querySelector("[data-check]");
    form.querySelectorAll(".q").forEach((q) => {
      const accepted = q.dataset.answer.split("|")[0].toLowerCase();
      const select = q.querySelector("select");
      const opt = Array.from(select.options).find((o) => o.value.toLowerCase() === accepted);
      if (opt) select.value = opt.value;
    });
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    assert("grammar quiz scores 5/5", form.querySelector("[data-result-score]").textContent === "5 / 5");
  `,

  "404.html": `
    assert("footer year is current", document.querySelector("[data-year]").textContent === String(new Date().getFullYear()));
  `,
};

const runner = (tests) => `
(async function () {
  const out = document.createElement("pre");
  out.id = "test-output";
  document.body.appendChild(out);
  const results = [];
  const assert = (name, cond) => results.push((cond ? "PASS " : "FAIL ") + name);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
${tests}
  } catch (err) {
    results.push("FAIL crashed: " + (err && err.message));
  }
  results.push((window.__errors.length ? "FAIL " : "PASS ") + "no JS errors" + (window.__errors.length ? ": " + window.__errors.join(" | ") : ""));
  out.textContent = results.join("\\n");
})();`;

let failedSuites = 0;
let passes = 0;
let fails = 0;

for (const [page, tests] of Object.entries(suites)) {
  const source = fs.readFileSync(path.join(root, page), "utf8");
  const temp = path.join(root, ".__regression-" + page);

  const preload = preloads[page] ? "\n<script>" + preloads[page] + "</script>" : "";
  let html = source.replace(
    '<script src="js/main.js"></script>',
    STUB + preload + '\n  <script src="js/main.js"></script>'
  );
  html = html.replace("</body>", "<script>" + runner(tests) + "</script>\n</body>");
  fs.writeFileSync(temp, html, "utf8");

  const url = "file:///" + temp.replace(/\\/g, "/").replace(/ /g, "%20");
  let dom = "";
  try {
    dom = execFileSync(
      browser,
      ["--headless=new", "--disable-gpu", "--window-size=500,900", "--virtual-time-budget=8000", "--dump-dom", url],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    );
  } catch (e) {
    dom = "";
  } finally {
    fs.unlinkSync(temp);
  }

  console.log("\n" + page);
  const match = dom.match(/<pre id="test-output">([\s\S]*?)<\/pre>/);
  if (!match) {
    failedSuites++;
    console.log("  FAIL no test output (page did not run the tests)");
    continue;
  }

  const text = match[1]
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

  text.split("\n").forEach((line) => {
    if (line.startsWith("PASS")) passes++;
    if (line.startsWith("FAIL")) {
      fails++;
      failedSuites++;
    }
    console.log("  " + line);
  });
}

console.log("\n========================================");
console.log(passes + " passed, " + fails + " failed");
process.exit(fails ? 1 : 0);
