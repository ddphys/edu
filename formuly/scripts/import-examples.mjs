// Builds src/data/examples.json from data/fipi-formula-examples.json,
// keeping only examples for cards that exist in src/examples.
// Usage: node scripts/import-examples.mjs [path/to/fipi-formula-examples.json]
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = process.argv[2] || join(root, "data", "fipi-formula-examples.json");
const data = JSON.parse(readFileSync(src, "utf8"));

const cardIds = new Set(
  readdirSync(join(root, "src", "examples"))
    .filter((f) => f.endsWith(".md") && f !== "new.md")
    .map((f) => f.replace(/\.md$/, "").toUpperCase())
);

const examples = {};
let count = 0;
for (const e of data.examples) {
  if (!cardIds.has(e.card_id)) continue;
  const t = data.tasks[e.task_id];
  if (!t) throw new Error(`No task ${e.task_id} for ${e.id}`);
  const item = {
    id: e.id,
    formulaIndex: e.formula_index,
    formula: e.formula_latex || "",
    source: {
      kind: t.source_kind,
      label: t.source_label,
      url: t.source_url || null,
    },
    condition: t.condition_markdown,
    figures: t.figure_urls || [],
    solution: e.solution,
  };
  (examples[e.card_id.toLowerCase()] ||= []).push(item);
  count++;
}
for (const list of Object.values(examples)) list.sort((a, b) => a.formulaIndex - b.formulaIndex);

const out = join(root, "src", "data", "examples.json");
writeFileSync(out, JSON.stringify({ referenceDataUrl: data.source?.reference_data_url ?? null, examples }, null, 1));
console.log(`${count} examples for ${Object.keys(examples).length} cards -> ${out}`);
