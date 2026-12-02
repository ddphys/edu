// Validates card files (port of src/utils/parser.ts rules) and renders a preview sheet.
// Usage: npm i katex playwright-core; node cards-check.mjs <cards-bundle.md> <out-dir>
// Input: project file like claude/cards-q.md (cards between FILE/END marker lines).
// Output: per-card PNG previews and preview.html in <out-dir>, exit code 1 on problems.
import katex from "katex";
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const [bundlePath, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const bundle = readFileSync(bundlePath, "utf8");

// --- unpack ---
const files = [];
const re = /^<<<FILE (.+?)>>>\n([\s\S]*?)\n<<<END>>>$/gm;
let m;
while ((m = re.exec(bundle))) files.push({ path: m[1], text: m[2] + "\n" });

// --- parser port ---
function findMatchingBrace(s, start) {
  let depth = 1;
  for (let i = start; i < s.length; i++) {
    if (s[i] === "\\") { i++; continue; }
    if (s[i] === "{") depth++;
    else if (s[i] === "}") { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}
function convertMark(line, eqTerms, order) {
  let out = "", i = 0;
  while (i < line.length) {
    if (line.substring(i, i + 6) === "\\mark[") {
      const cs = i + 6, ce = line.indexOf("]", cs);
      if (ce === -1 || line[ce + 1] !== "{") throw new Error("malformed \\mark in: " + line);
      const cls = line.substring(cs, ce);
      eqTerms.add(cls);
      if (!order.includes(cls)) order.push(cls);
      const st = ce + 2, en = findMatchingBrace(line, st);
      if (en === -1) throw new Error("unmatched brace in: " + line);
      const content = line.substring(st, en - 1);
      if (content.includes("\\mark[")) throw new Error("nested \\mark is not converted by the site parser: " + line);
      out += `\\htmlClass{term-${cls}}{${content}}`;
      i = en;
    } else out += line[i++];
  }
  return out;
}
function parse(md) {
  const lines = md.split("\n");
  let title = "Untitled", latex = "", description = "", inEq = false, section = "none", cur = "", curLines = [], pdf;
  const defs = new Map(), order = [], eqTerms = new Set(), descTerms = new Set(), cond = [], note = [];
  for (const line of lines) {
    if (title === "Untitled" && /^#\s+[^#]/.test(line)) { title = line.substring(2).trim(); continue; }
    if (line.trim() === "$$") { inEq = !inEq; continue; }
    if (inEq) { latex += convertMark(line, eqTerms, order) + "\n"; continue; }
    const pm = line.match(/^<!--\s*PDF\s+([^>]*?)\s*-->\s*$/);
    if (pm) { pdf = pm[1]; continue; }
    const h = line.trim();
    if (h === "## Description") { section = "description"; continue; }
    if (h === "## Conditions") { section = "conditions"; continue; }
    if (h === "## Note") { section = "note"; continue; }
    if (/^## \./.test(line)) { if (cur) defs.set(cur, curLines.join("\n").trim()); cur = line.substring(4).trim(); curLines = []; section = "none"; continue; }
    if (line.startsWith("## ")) { section = "none"; continue; }
    if (section === "conditions") { cond.push(line); continue; }
    if (section === "note") { note.push(line); continue; }
    if (section === "description" && !line.trim()) { description = description.trimEnd() + "\n\n"; continue; }
    if (section === "description" && line.trim() && !line.startsWith("#")) {
      description += line.replace(/\[([^\]]+)\]\{\.([^\}]+)\}/g, (_m, t, c) => { descTerms.add(c); return `<span class="term-${c}">${t}</span>`; }) + " ";
      continue;
    }
    if (cur && line.trim() && !line.startsWith("#")) curLines.push(line);
  }
  if (cur) defs.set(cur, curLines.join("\n").trim());
  const errors = [], warnings = [];
  const idp = /^[a-z][a-z0-9-]*$/;
  for (const t of new Set([...eqTerms, ...descTerms, ...defs.keys()])) if (!idp.test(t)) errors.push(`invalid ID ${t}`);
  for (const t of descTerms) if (!eqTerms.has(t)) errors.push(`"${t}" in description but not marked in equation`);
  for (const t of eqTerms) if (!defs.has(t)) errors.push(`"${t}" marked but has no definition`);
  for (const t of eqTerms) if (!descTerms.has(t)) warnings.push(`"${t}" marked but not used in description`);
  for (const t of defs.keys()) if (!eqTerms.has(t)) warnings.push(`definition "${t}" never marked`);
  const paragraphs = description.trim().split(/\n\n+/).map((s) => s.trim()).filter(Boolean);
  return { title, latex: latex.trim(), paragraphs, defs, order, cond: cond.join("\n").trim(), note: note.join("\n").trim(), pdf, errors, warnings };
}

// --- rich text (definitions, conditions, notes) ---
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function inline(text, problems) {
  const math = [];
  const t = text.replace(/\$([^$]+)\$/g, (_m, tex) => {
    try { math.push(katex.renderToString(tex, { throwOnError: true, strict: false, trust: true })); }
    catch (e) { problems.push(`inline math error: ${tex}: ${e.message}`); math.push(esc(tex)); }
    return `\u0000${math.length - 1}\u0000`;
  });
  if (t.includes("$")) problems.push(`unbalanced $ in: ${text}`);
  return esc(t).replace(/\u0000(\d+)\u0000/g, (_m, i) => math[+i]);
}
function rich(text, problems) {
  const out = []; let para = [], list = [];
  const fp = () => { if (para.length) out.push(`<p>${inline(para.join(" "), problems)}</p>`); para = []; };
  const fl = () => { if (list.length) out.push(`<ul>${list.map((l) => `<li>${l}</li>`).join("")}</ul>`); list = []; };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) { fp(); fl(); continue; }
    const u = line.match(/^(Единица|Единицы):\s*(.*)$/);
    if (u) { fp(); fl(); out.push(`<p class="unit"><span class="ul">${u[1]}</span> <span class="uv">${inline(u[2], problems)}</span></p>`); continue; }
    const it = line.match(/^-\s+(.*)$/);
    if (it) { fp(); list.push(inline(it[1], problems)); continue; }
    fl(); para.push(line);
  }
  fp(); fl();
  return out.join("");
}

// --- checks + preview ---
const palette = ["#7c3aed", "#059669", "#db2777", "#2563eb", "#dc2626", "#0891b2", "#d97706", "#9333ea", "#0d9488", "#65a30d", "#4f46e5", "#ea580c"];
let bad = 0;
const blocks = [];
for (const f of files) {
  const id = f.path.split("/").pop().replace(".md", "").toUpperCase();
  const p = parse(f.text);
  const problems = [...p.errors];
  if (/—/.test(f.text)) problems.push("long dash found");
  if (/\p{Extended_Pictographic}/u.test(f.text)) problems.push("emoji found");
  if (!p.pdf) problems.push("no PDF pages comment");
  let eqHtml = "";
  if (p.latex) {
    try { eqHtml = katex.renderToString(p.latex, { displayMode: true, trust: true, strict: false, throwOnError: true }); }
    catch (e) { problems.push("equation error: " + e.message); }
  }
  for (const [k, d] of p.defs) {
    if (!/^(Единица|Единицы):\s*\S/m.test(d)) problems.push(`definition "${k}" has no unit line`);
    if (!/^\$[^$]+\$\s*:/.test(d)) problems.push(`definition "${k}" does not start with "$symbol$:"`);
  }
  if (p.order.length > palette.length) problems.push("more than 12 terms");
  const css = p.order.map((t, i) => `#${id} .term-${t}{color:${palette[i]}}`).join("\n");
  const defsHtml = [...p.defs].map(([k, d]) => `<div class="def term-${k}" style="border-left-color:${palette[p.order.indexOf(k)] || "#999"}"><code>.${k}</code>${rich(d, problems)}</div>`).join("");
  const condHtml = p.cond ? `<div class="blk"><h4>Условия</h4>${rich(p.cond, problems)}</div>` : "";
  const noteHtml = p.note ? `<div class="blk note"><h4>Примечание редактора</h4>${rich(p.note, problems)}</div>` : "";
  blocks.push(`<section id="${id}"><style>${css}</style><p class="chip">${id} · PDF ${p.pdf || "?"}</p><h2>${esc(p.title)}</h2>
  ${eqHtml ? `<div class="eq">${eqHtml}</div>` : `<div class="eq none">карточка без формулы</div>`}
  <div class="desc">${p.paragraphs.map((x) => `<p>${x}</p>`).join("")}</div>${condHtml}${noteHtml}<div class="defs">${defsHtml}</div></section>`);
  const status = problems.length ? "FAIL" : "OK  ";
  if (problems.length) bad++;
  console.log(`${status} ${id}  terms=${p.order.length}  defs=${p.defs.size}  warnings=${p.warnings.length}${p.warnings.length ? " [" + p.warnings.join("; ") + "]" : ""}`);
  for (const pr of problems) console.log("     - " + pr);
}
console.log(`${files.length} cards, ${bad} with problems`);

const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<link rel="stylesheet" href="${pathToFileURL(resolve("node_modules/katex/dist/katex.min.css"))}">
<style>
body{font-family:"DejaVu Sans",Arial,sans-serif;margin:0;padding:20px;width:900px;color:#1b2130;background:#fff}
section{border:1px solid #c9d0dd;border-radius:14px;padding:16px 20px;margin-bottom:18px}
.chip{font:600 12px monospace;color:#6f7789;margin:0 0 4px}
h2{font-size:20px;margin:0 0 10px}
.eq{border:1px solid #c9d0dd;border-radius:12px;padding:18px 10px;font-size:1.35em}
.eq.none{font-size:13px;color:#8a92a3;text-align:center;border-style:dashed}
.eq .katex-display{margin:0}
.desc{font-size:15.5px;line-height:1.6;margin-top:12px}
.desc p{margin:0 0 8px}
.desc span{font-weight:600}
.blk{margin-top:8px;font-size:14px;line-height:1.5}
.blk h4{margin:0 0 2px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6f7789}
.blk p{margin:0}.blk ul{margin:0;padding-left:20px}
.note{background:#fff8e8;border-left:3px solid #e0a93a;padding:8px 12px;border-radius:0 8px 8px 0}
.defs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.def{border:1px solid #e2e6ee;border-left:4px solid;border-radius:8px;padding:6px 10px;font-size:13px;line-height:1.45;color:#1b2130!important}
.def code{float:right;color:#8a92a3;font-size:11px}
.def p{margin:0}
.unit{margin-top:3px!important}.ul{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#6f7789}.uv{background:#eef0f6;border-radius:999px;padding:0 8px}
</style></head><body>${blocks.join("\n")}</body></html>`;
writeFileSync(`${outDir}/preview.html`, html);

const dir = "/opt/pw-browsers/" + readdirSync("/opt/pw-browsers").find((d) => /^chromium-\d+$/.test(d));
const browser = await chromium.launch({ executablePath: dir + "/chrome-linux64/chrome" });
const page = await browser.newPage({ viewport: { width: 940, height: 800 }, deviceScaleFactor: 1.4 });
await page.goto(pathToFileURL(resolve(`${outDir}/preview.html`)).href);
await page.waitForTimeout(300);
for (const f of files) {
  const id = f.path.split("/").pop().replace(".md", "").toUpperCase();
  await page.locator(`#${id}`).screenshot({ path: `${outDir}/${id}.png` });
}
await browser.close();
process.exit(bad ? 1 : 0);
