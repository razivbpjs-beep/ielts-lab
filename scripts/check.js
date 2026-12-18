#!/usr/bin/env node
/**
 * IELTS Lab – local checks (no dependencies).
 * Usage: node scripts/check.js
 *
 * Checks:
 *  1. js/main.js parses
 *  2. HTML tags are balanced on every page
 *  3. no duplicate ids within a page
 *  4. local links and #anchors resolve
 *  5. CSS classes are all used (classes added by JS count as used)
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const pages = fs.readdirSync(root).filter((f) => f.endsWith(".html")).sort();
const js = fs.readFileSync(path.join(root, "js", "main.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css", "styles.css"), "utf8");

let failures = 0;
const ok = (msg) => console.log("  ok   " + msg);
const bad = (msg) => { failures++; console.log("  FAIL " + msg); };

/* 1. JS parses --------------------------------------------------------- */
try {
  new Function(js); // parse only, never runs
  ok("js/main.js parses");
} catch (e) {
  bad("js/main.js: " + e.message);
}

/* 2–3. HTML structure, ids, classes ------------------------------------ */
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const usedClasses = new Set();
const idsByPage = new Map();
const linksByPage = new Map();

for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  const stack = [];
  const ids = new Set();
  const links = [];
  const tagRe = /<!--[\s\S]*?-->|<![^>]*>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
  let m;

  while ((m = tagRe.exec(html))) {
    if (m[0].startsWith("<!--") || m[0].startsWith("<!")) continue;
    const closing = m[1] === "/";
    const tag = m[2].toLowerCase();
    const attrs = m[3] || "";
    const selfClosed = m[4] === "/";

    if (closing) {
      const top = stack.pop();
      if (top !== tag) bad(page + ": </" + tag + "> does not match <" + (top || "none") + ">");
    } else if (!VOID.has(tag) && !selfClosed) {
      stack.push(tag);
    }

    const idAttr = attrs.match(/\bid\s*=\s*"([^"]+)"/);
    if (idAttr) {
      if (ids.has(idAttr[1])) bad(page + ': duplicate id "' + idAttr[1] + '"');
      else ids.add(idAttr[1]);
    }

    const classAttr = attrs.match(/\bclass\s*=\s*"([^"]+)"/);
    if (classAttr) classAttr[1].split(/\s+/).forEach((c) => c && usedClasses.add(c));

    const hrefAttr = attrs.match(/\bhref\s*=\s*"([^"]+)"/);
    if (hrefAttr) links.push(hrefAttr[1]);
  }

  if (stack.length) bad(page + ": unclosed <" + stack.join(">, <") + ">");
  idsByPage.set(page, ids);
  linksByPage.set(page, links);
}
if (!failures) ok("HTML tags balanced");

/* 4. Local links ------------------------------------------------------- */
let linkErrors = 0;
for (const [page, links] of linksByPage) {
  for (const href of links) {
    if (/^(https?:|mailto:|data:|tel:)/.test(href)) continue;
    if (href.startsWith("#")) {
      if (href !== "#" && !idsByPage.get(page).has(href.slice(1))) {
        bad(page + ': missing anchor "' + href + '"');
        linkErrors++;
      }
      continue;
    }
    const [file, hash] = href.split("#");
    const target = path.join(root, file);
    if (!fs.existsSync(target)) {
      bad(page + ': broken link "' + href + '"');
      linkErrors++;
      continue;
    }
    if (hash && file.endsWith(".html")) {
      const targetIds = idsByPage.get(path.basename(file));
      if (targetIds && !targetIds.has(hash)) {
        bad(page + ': "' + href + '" – anchor not found in ' + file);
        linkErrors++;
      }
    }
  }
}
if (!linkErrors) ok("local links resolve");

/* 5. Unused CSS classes ------------------------------------------------ */
const cssClasses = new Set();
for (const m of css.matchAll(/\.([a-zA-Z][\w-]*)/g)) cssClasses.add(m[1]);
const unused = [...cssClasses].filter((c) => !usedClasses.has(c) && !js.includes(c));
if (unused.length) console.log("  note unused CSS classes: " + unused.join(", "));
else ok("no unused CSS classes");

/* 6. Heading order ------------------------------------------------------ */
let headingProblems = 0;
for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
  if (!levels.length) continue;
  if (levels[0] !== 1) { bad(page + ": first heading is h" + levels[0] + ", expected h1"); headingProblems++; }
  for (let i = 1; i < levels.length; i += 1) {
    if (levels[i] > levels[i - 1] + 1) {
      bad(page + ": heading jump h" + levels[i - 1] + " → h" + levels[i]);
      headingProblems++;
    }
  }
}
if (!headingProblems) ok("heading order has no skips");

/* 7. Answer keys are reachable ------------------------------------------ */
const normalize = (v) =>
  String(v).toLowerCase().replace(/[£$€]/g, "").replace(/,/g, "")
    .replace(/[–—]/g, "-").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");

let qProblems = 0;
let qCount = 0;
for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  const qs = [...html.matchAll(/<article class="q"[^>]*data-answer="([^"]*)"[^>]*>([\s\S]*?)<\/article>/g)];
  qs.forEach((m, i) => {
    qCount += 1;
    const label = page + " question " + (i + 1);
    const accepted = m[1].split("|").map(normalize).filter(Boolean);
    const body = m[2];
    if (!accepted.length) { bad(label + ": empty data-answer"); qProblems++; return; }
    if (!body.includes('class="explain"')) { bad(label + ": no explanation"); qProblems++; }
    const radios = [...body.matchAll(/<input[^>]*type="radio"[^>]*value="([^"]*)"/g)].map((x) => normalize(x[1]));
    const options = [...body.matchAll(/<option value="([^"]*)"/g)].map((x) => normalize(x[1])).filter(Boolean);
    const choices = radios.length ? radios : options;
    if (choices.length && !accepted.some((a) => choices.includes(a))) {
      bad(label + ': answer "' + m[1] + '" matches none of: ' + choices.join(", "));
      qProblems++;
    }
  });
}
if (!qProblems) ok(qCount + " questions have reachable answers and explanations");

/* 8. Form fields have accessible names ----------------------------------- */
let labelProblems = 0;
for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  [...html.matchAll(/<(input|select|textarea)\b([^>]*)>/g)].forEach((m) => {
    const tag = m[1];
    const attrs = m[2];
    if (tag === "input" && /\btype="(hidden|submit|reset|button)"/.test(attrs)) return;
    if (/\baria-label(ledby)?=/.test(attrs)) return;
    const idMatch = attrs.match(/\bid="([^"]+)"/);
    if (idMatch && html.includes('for="' + idMatch[1] + '"')) return;
    if (tag === "input" && /\btype="(radio|checkbox)"/.test(attrs)) {
      const wrapped = html.lastIndexOf("<label", m.index) > html.lastIndexOf("</label>", m.index);
      if (wrapped) return;
    }
    bad(page + ": form field without a label -> <" + tag + " " + attrs.trim().slice(0, 48) + "…>");
    labelProblems += 1;
  });
}
if (!labelProblems) ok("every form field has an accessible name");

/* 9. Informative SVGs have a name ---------------------------------------- */
let svgProblems = 0;
for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  [...html.matchAll(/<svg\b([^>]*)>/g)].forEach((m) => {
    if (/role="img"/.test(m[1]) && !/aria-label(ledby)?=/.test(m[1])) {
      bad(page + ": svg with role=img but no aria-label");
      svgProblems += 1;
    }
  });
}
if (!svgProblems) ok("every informative SVG has an aria-label");

/* 10. Text contrast (WCAG AA) -------------------------------------------- */
const luminance = (hex) => {
  const [r, g, b] = hex.replace("#", "").match(/../g).map((x) => {
    let v = parseInt(x, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};
const pairs = [
  ["body text", "#17202e", "#faf9f5"],
  ["muted text on page background", "#5c6779", "#faf9f5"],
  ["muted text on cards", "#5c6779", "#ffffff"],
  ["muted text in the footer", "#5c6779", "#f3f1ea"],
  ["brand links on white", "#2456a6", "#ffffff"],
  ["badge text", "#1b4483", "#e9eefb"],
  ["accent badge text", "#a8461a", "#fdeee5"],
  ["option text", "#39465a", "#ffffff"],
  ["correct answer text", "#177a4c", "#e9f7ef"],
  ["wrong answer text", "#b3372f", "#fdeeee"],
];
let contrastProblems = 0;
pairs.forEach(([label, fg, bg]) => {
  const ratio = contrast(fg, bg);
  if (ratio < 4.5) {
    bad("contrast " + ratio.toFixed(2) + ":1 (needs 4.5:1) – " + label);
    contrastProblems += 1;
  }
});
if (!contrastProblems) ok("text colour pairs meet WCAG AA (4.5:1)");

console.log("");
if (failures) {
  console.log(failures + " problem(s) found.");
  process.exit(1);
}
console.log("All checks passed.");
