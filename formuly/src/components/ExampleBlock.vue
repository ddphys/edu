<template>
  <details class="example" :style="{ '--ex-accent': accent }">
    <summary>
      <span class="ex-chevron" aria-hidden="true">›</span>
      <span class="ex-pill">Пример</span>
      <span v-if="formulaHtml" class="ex-formula" v-html="formulaHtml"></span>
    </summary>

    <div class="ex-sheet">
      <p class="ex-hand ex-heading">Задача</p>
      <div class="ex-condition" v-html="conditionHtml"></div>
      <p v-if="example.source.url" class="ex-meta">
        <a :href="example.source.url" target="_blank" rel="noopener">{{
          example.source.label
        }}</a>
      </p>

      <div class="ex-work" aria-label="Решение">
        <div class="ex-given">
          <p class="ex-hand ex-label">Дано:</p>
          <ul>
            <li v-for="(g, i) in example.solution.given" :key="i" v-html="part(g)"></li>
          </ul>
          <div class="ex-find">
            <p class="ex-hand ex-label">Найти:</p>
            <div v-html="part(example.solution.find)"></div>
          </div>
        </div>
        <div class="ex-steps">
          <p class="ex-hand ex-label">Решение:</p>
          <div
            v-for="(s, i) in example.solution.steps"
            :key="i"
            class="ex-step"
            :class="{ text: !s.latex }"
            v-html="part(s, true)"
          ></div>
          <div class="ex-answer">
            <span class="ex-hand">Ответ:</span>
            <span class="ex-answer-value" v-html="part(example.solution.answer)"></span>
          </div>
        </div>
      </div>
    </div>
  </details>
</template>

<script setup lang="ts">
import { computed } from "vue";
import katex from "katex";
import { renderRichText } from "../utils/richText";
import type { CardExample, SolutionPart } from "../exampleData";

const props = defineProps<{ example: CardExample; accent?: string }>();

function tex(latex: string, display = false): string {
  return katex.renderToString(latex, { displayMode: display, throwOnError: false, strict: false });
}

function part(p: SolutionPart, display = false): string {
  if (p.latex) return tex(p.latex, display);
  if (p.markdown) return renderRichText(p.markdown);
  return "";
}

const formulaHtml = computed(() => (props.example.formula ? tex(props.example.formula) : ""));
const conditionHtml = computed(() => renderRichText(props.example.condition));
</script>

<style scoped>
.example {
  --ex-color: var(--ex-accent, var(--accent-color));
  border: 2px solid color-mix(in srgb, var(--ex-color) 45%, var(--border-color));
  border-radius: 16px;
  background: var(--bg-primary);
  overflow: hidden;
}

.example + .example {
  margin-top: 0.875rem;
}

.example[open] {
  border-color: var(--ex-color);
}

summary {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  cursor: pointer;
  list-style: none;
  font-family: var(--font-ui);
  font-size: 0.875rem;
  color: var(--text-secondary);
  background: color-mix(in srgb, var(--ex-color) 7%, transparent);
}

summary::-webkit-details-marker {
  display: none;
}

summary:hover {
  background: color-mix(in srgb, var(--ex-color) 13%, transparent);
}

summary:focus-visible {
  outline: 2px solid var(--ex-color);
  outline-offset: -2px;
}

.ex-chevron {
  display: inline-block;
  width: 0.75rem;
  font-size: 1.25rem;
  line-height: 1;
  color: var(--ex-color);
  transition: transform 0.15s ease;
}

.example[open] .ex-chevron {
  transform: rotate(90deg);
}

.ex-pill {
  padding: 0.125rem 0.625rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ex-color) 20%, transparent);
  color: var(--text-primary);
  font-weight: 600;
  font-size: 0.8125rem;
}

.ex-formula {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--text-primary);
  font-size: 1.0625rem;
}

.ex-source {
  margin-left: auto;
  flex-shrink: 0;
  padding: 0.0625rem 0.5rem;
  border: 1px dashed var(--border-strong);
  border-radius: 6px;
  font-size: 0.6875rem;
  color: var(--text-tertiary);
}

/* Calm sheet: one sans family, accent color only for labels and the answer */
.ex-sheet {
  padding: 1.25rem 1.5rem 1.5rem;
  background-color: var(--card);
  color: var(--card-ink);
  font-family: var(--font-ui);
}

.ex-hand {
  margin: 0;
  font-family: var(--font-ui);
  font-weight: 600;
  font-size: 0.6875rem;
  line-height: 1.2;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--ex-color) 55%, var(--card-ink));
}

.ex-heading {
  margin-bottom: 0.375rem;
}

.ex-condition {
  font-size: 1.0625rem;
  line-height: 1.65;
}

.ex-condition :deep(p + p),
.ex-condition :deep(p + .table-wrap),
.ex-condition :deep(.table-wrap + p) {
  margin-top: 0.5rem;
}

.ex-condition :deep(.table-wrap) {
  overflow-x: auto;
}

.ex-condition :deep(table) {
  border-collapse: collapse;
  font-size: 0.9375rem;
}

.ex-condition :deep(th),
.ex-condition :deep(td) {
  border: 1px solid var(--border-strong);
  padding: 0.25rem 0.625rem;
  text-align: center;
  font-weight: 400;
}

.ex-sheet .ex-meta {
  margin: 0.375rem 0 1.125rem 0;
  font-family: var(--font-ui);
  font-size: 0.6875rem;
  color: var(--text-tertiary);
}

.ex-meta a {
  color: inherit;
}

/* Written work: «Дано» and «Найти» on the left, the solution to the right of a rule */
.ex-work {
  display: grid;
  grid-template-columns: minmax(8rem, max-content) minmax(0, 1fr);
  color: var(--card-ink);
}

.ex-label {
  margin-bottom: 0.25rem;
}

.ex-given {
  padding: 0 1.25rem 0.25rem 0;
  border-right: 1px solid var(--border-color);
}

.ex-given ul {
  list-style: none;
  margin: 0.25rem 0 0 0;
  padding: 0;
}

.ex-given li {
  padding: 0.125rem 0;
}

.ex-find {
  margin-top: 0.5rem;
  padding-top: 0.375rem;
  border-top: 1px solid var(--border-color);
}

.ex-steps {
  min-width: 0;
  padding: 0 0 0.25rem 1.25rem;
}

.ex-step {
  overflow-x: auto;
  overflow-y: hidden;
}

.ex-step :deep(.katex-display) {
  margin: 0.375rem 0;
  text-align: left;
}

.ex-step :deep(.katex-display > .katex) {
  text-align: left;
}

.ex-step.text {
  margin: 0.375rem 0;
  font-size: 1rem;
  line-height: 1.55;
  color: var(--card-ink);
}

.ex-answer {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.625rem;
  margin-top: 0.75rem;
  padding: 0.375rem 0.875rem;
  border-radius: 10px;
  background: color-mix(in srgb, var(--ex-color) 12%, transparent);
}

.ex-answer-value {
  font-weight: 600;
  font-size: 1.0625rem;
  color: var(--card-ink);
}

.ex-answer-value :deep(p) {
  margin: 0;
}

@media (prefers-reduced-motion: reduce) {
  .ex-chevron {
    transition: none;
  }
}

@media (max-width: 768px) {
  summary {
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0.75rem 0.875rem;
  }

  .ex-sheet {
    padding: 1rem 1rem 1.125rem;
  }

  .ex-condition {
    font-size: 1rem;
  }

  .ex-work {
    grid-template-columns: minmax(0, 1fr);
  }

  .ex-given {
    padding: 0 0 0.5rem 0;
    border-right: none;
    border-bottom: 1px solid var(--border-color);
  }

  .ex-steps {
    padding: 0.5rem 0 0 0;
  }
}
</style>
