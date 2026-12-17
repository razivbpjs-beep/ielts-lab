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

console.log("");
if (failures) {
  console.log(failures + " problem(s) found.");
  process.exit(1);
}
console.log("All checks passed.");
