<template>
  <div
    class="hover-explanation"
    :class="{ visible: isOpen }"
    :style="{ '--term-color': color || 'var(--accent-color)' }"
    aria-live="polite"
  >
    <template v-if="isOpen">
      <div v-if="symbolHtml" class="def-symbol" v-html="symbolHtml"></div>
      <div class="def-body" v-html="bodyHtml"></div>
    </template>
    <p v-else class="def-placeholder">
      Нажмите на величину в формуле или в тексте, чтобы увидеть её смысл и единицу
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import katex from 'katex'
import { renderRichText } from '../../utils/richText'

const props = defineProps<{
  definition: string | null
  color: string | null
  visible: boolean
}>()

const isOpen = computed(() => props.visible && !!props.definition)

// A definition that starts with "$symbol$: text" shows the symbol separately
const parts = computed(() => {
  const d = props.definition ?? ''
  const m = d.match(/^\$([^$]+)\$\s*[:,]\s*/)
  if (!m) return { symbol: '', body: d }
  const rest = d.slice(m[0].length)
  return { symbol: m[1], body: rest.charAt(0).toUpperCase() + rest.slice(1) }
})

const symbolHtml = computed(() => {
  if (!parts.value.symbol) return ''
  return katex.renderToString(parts.value.symbol, {
    displayMode: false,
    throwOnError: false,
    strict: false,
  })
})

const bodyHtml = computed(() => renderRichText(parts.value.body))
</script>

<style scoped>
.hover-explanation {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  column-gap: 1.25rem;
  min-height: 6rem;
  width: 100%;
  margin: 1.75rem 0 0 0;
  padding: 1rem 1.25rem;
  border: 1px dashed var(--border-strong);
  border-radius: 14px;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-math);
  font-size: 1.0625rem;
  line-height: 1.6;
  text-align: left;
}

/* stays in view at the bottom edge while a term is selected */
.hover-explanation.visible {
  position: sticky;
  bottom: 0.75rem;
  z-index: 30;
  border: 1px solid var(--border-color);
  border-left: 4px solid var(--term-color);
  background: var(--surface-raised);
  color: var(--text-primary);
  animation: def-in 0.15s ease-out;
}

@keyframes def-in {
  from { opacity: 0.4; }
  to { opacity: 1; }
}

.def-placeholder {
  grid-column: 1 / -1;
  margin: 0;
  font-family: var(--font-ui);
  font-size: 0.9375rem;
  color: var(--text-tertiary);
  text-align: center;
}

.def-symbol {
  min-width: 3.25rem;
  font-size: 1.875rem;
  line-height: 1;
  text-align: center;
  color: var(--term-color);
}

.def-body :deep(p) {
  margin: 0;
}

.def-body :deep(p + p) {
  margin-top: 0.375rem;
}

.def-body :deep(.unit) {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  margin-top: 0.5rem;
  font-family: var(--font-ui);
}

.def-body :deep(.unit-label) {
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-tertiary);
}

.def-body :deep(.unit-value) {
  padding: 0.0625rem 0.625rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--term-color) 16%, transparent);
  color: var(--text-primary);
  font-size: 0.9375rem;
  font-weight: 500;
}

@media (prefers-reduced-motion: reduce) {
  .hover-explanation.visible {
    animation: none;
  }
}

@media (max-width: 768px) {
  .hover-explanation {
    column-gap: 0.875rem;
    min-height: 5rem;
    margin-top: 1.25rem;
    padding: 0.75rem 0.875rem;
    font-size: 1rem;
    line-height: 1.5;
  }

  .def-symbol {
    min-width: 2.5rem;
    font-size: 1.5rem;
  }
}
</style>
