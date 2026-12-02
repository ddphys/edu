<template>
  <article class="card-view" :style="{ '--sec': secVar }">
    <header class="card-head">
      <p class="eyebrow">
        <span class="id-chip">{{ chip }}</span>
        <span v-if="section" class="section">{{ section }}</span>
      </p>
      <h1>{{ content.title }}</h1>
    </header>

    <div class="formula-card">
      <span class="formula-tag" aria-hidden="true">Формула</span>
      <EquationDisplay
        :latex="content.latex"
        :term-order="termOrder"
        :active-term="activeTerm"
        :get-term-color="getTermColor"
        :colors="colors"
        @hover="setHover"
        @click="handleTermClick"
      />
    </div>

    <DescriptionPanel
      :description="content.description"
      :term-order="termOrder"
      :active-term="activeTerm"
      :get-term-color="getTermColor"
      :colors="colors"
      @hover="setHover"
      @click="handleTermClick"
    />

    <DefinitionPopup
      :definition="activeDefinition"
      :color="activeColor"
      :visible="!!activeTerm"
    />

    <section v-if="conditionsHtml" class="info-block conditions" aria-label="Условия применимости">
      <h2>Условия</h2>
      <div class="rich" v-html="conditionsHtml"></div>
    </section>

    <section v-if="examples.length" class="info-block examples" aria-label="Примеры задач">
      <h2>{{ examples.length > 1 ? "Примеры задач" : "Пример задачи" }}</h2>
      <ExampleBlock v-for="ex in examples" :key="ex.id" :example="ex" accent="var(--sec)" />
    </section>

    <section v-if="noteHtml" class="info-block note" aria-label="Примечание редактора">
      <h2>Примечание редактора</h2>
      <div class="rich" v-html="noteHtml"></div>
    </section>
  </article>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import type { ParsedContent } from "../utils/parser";
import type { ColorScheme } from "../export";
import { buildTermColorMap } from "../utils/colorSchemes";
import { renderRichText } from "../utils/richText";
import { formatCardId, sectionTitle, NEW_CARD_ID } from "../cards";

import EquationDisplay from "./equation/EquationDisplay.vue";
import DescriptionPanel from "./equation/DescriptionPanel.vue";
import DefinitionPopup from "./equation/DefinitionPopup.vue";
import ExampleBlock from "./ExampleBlock.vue";
import { getExamples } from "../exampleData";

const props = defineProps<{
  content: ParsedContent;
  colors: ColorScheme;
  cardId?: string;
}>();

const termOrder = computed(() => props.content.termOrder);

const isDraft = computed(() => !props.cardId || props.cardId === NEW_CARD_ID);
const chip = computed(() => (isDraft.value ? "Черновик" : formatCardId(props.cardId!)));
const section = computed(() => (isDraft.value ? "" : sectionTitle(props.cardId!)));

const secVar = computed(() => {
  const k = props.cardId?.[0];
  return isDraft.value || !k || !"mteq".includes(k) ? "var(--accent-color)" : `var(--sec-${k})`;
});

const examples = computed(() => (isDraft.value ? [] : getExamples(props.cardId)));

const conditionsHtml = computed(() =>
  props.content.conditions ? renderRichText(props.content.conditions) : ""
);
const noteHtml = computed(() =>
  props.content.note ? renderRichText(props.content.note) : ""
);

// Build color map once (O(1) lookups instead of O(n) indexOf)
const termColorMap = computed(() =>
  buildTermColorMap(termOrder.value, props.colors)
);

function getTermColor(term: string): string {
  return termColorMap.value.get(term) ?? "currentColor";
}

// Hover/click state (owned internally)
const hoveredTerm = ref<string | null>(null);
const clickedTerm = ref<string | null>(null);
const activeTerm = computed(() => clickedTerm.value ?? hoveredTerm.value);

const activeDefinition = computed(() => {
  if (!activeTerm.value) return null;
  return props.content.definitions.get(activeTerm.value) ?? null;
});

const activeColor = computed(() =>
  activeTerm.value ? getTermColor(activeTerm.value) : null
);

function setHover(term: string | null) {
  hoveredTerm.value = term;
}

function handleTermClick(term: string) {
  if (term === "") {
    clickedTerm.value = null;
  } else if (clickedTerm.value === term) {
    clickedTerm.value = null;
  } else {
    clickedTerm.value = term;
  }
}

// Escape clears the pinned definition
function handleKeydown(e: KeyboardEvent) {
  if (e.key === "Escape") {
    clickedTerm.value = null;
    hoveredTerm.value = null;
  }
}
onMounted(() => window.addEventListener("keydown", handleKeydown));
onUnmounted(() => window.removeEventListener("keydown", handleKeydown));

// Clear selection when the card changes, but keep it while the text is edited
watch(
  () => props.cardId,
  () => {
    clickedTerm.value = null;
    hoveredTerm.value = null;
  }
);

// Drop a pinned term that no longer exists after an edit
watch(
  () => props.content,
  (content) => {
    if (clickedTerm.value && !content.termOrder.includes(clickedTerm.value)) {
      clickedTerm.value = null;
    }
  }
);
</script>

<style scoped>
.card-view {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
}

.card-head {
  margin-bottom: 1.25rem;
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  margin: 0 0 0.625rem 0;
  font-family: var(--font-ui);
  font-size: 0.8125rem;
  color: var(--text-tertiary);
}

.id-chip {
  padding: 0.125rem 0.5rem;
  border: 1px solid color-mix(in srgb, var(--sec) 60%, var(--border-color));
  background: color-mix(in srgb, var(--sec) 12%, transparent);
  border-radius: 6px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--text-secondary);
}

.section {
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-size: 0.6875rem;
  font-weight: 600;
}

h1 {
  margin: 0;
  font-family: var(--font-math);
  font-size: 2rem;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.01em;
  color: var(--text-primary);
  text-wrap: balance;
}

/* Formula card: neutral raised surface, the main object of the page */
.formula-card {
  position: relative;
  padding: 2.5rem 1.5rem 2rem;
  border: 1px solid var(--border-strong);
  border-radius: 18px;
  background-color: var(--card);
  color: var(--card-ink);
  box-shadow: 0 1px 2px rgba(20, 25, 40, 0.06), 0 8px 24px -8px rgba(20, 25, 40, 0.14);
}

.formula-tag {
  position: absolute;
  top: 0.875rem;
  left: 1.125rem;
  font-family: var(--font-ui);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-tertiary);
}

:root[data-theme="dark"] .formula-card {
  box-shadow: 0 8px 24px -8px rgba(0, 0, 0, 0.5);
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .formula-card {
    box-shadow: 0 8px 24px -8px rgba(0, 0, 0, 0.5);
  }
}

.info-block {
  width: 100%;
  margin: 1.75rem 0 0 0;
  font-size: 1.0625rem;
  line-height: 1.65;
  color: var(--text-primary);
  text-align: left;
}

.info-block h2 {
  margin: 0 0 0.375rem 0;
  font-family: var(--font-ui);
  font-size: 0.6875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-tertiary);
}

.info-block.note {
  padding: 0.875rem 1.125rem;
  border-left: 3px solid var(--note-line);
  border-radius: 0 10px 10px 0;
  background: var(--note-bg);
  color: var(--text-secondary);
}

.info-block :deep(p) {
  margin: 0;
}

.info-block :deep(p + p),
.info-block :deep(p + ul) {
  margin-top: 0.5rem;
}

.info-block :deep(ul) {
  margin: 0;
  padding-left: 1.25rem;
}

.info-block :deep(li + li) {
  margin-top: 0.125rem;
}

@media (max-width: 768px) {
  .card-head {
    margin-bottom: 0.875rem;
  }

  h1 {
    font-size: 1.375rem;
  }

  .formula-card {
    padding: 2rem 0.5rem 1rem;
    border-radius: 12px;
  }

  .info-block {
    margin-top: 1.25rem;
    font-size: 1rem;
    line-height: 1.55;
  }
}
</style>
