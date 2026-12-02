<template>
  <div ref="descriptionRef" class="static-description" v-html="description"></div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick, onMounted } from 'vue'
import { applyTermColors, setupTermListeners, getTermElements, enableTermAccess } from '../../utils/termDom'
import type { ColorScheme } from '../../export'

const props = defineProps<{
  description: string
  termOrder: string[]
  activeTerm: string | null
  getTermColor: (term: string) => string
  colors: ColorScheme
}>()

const emit = defineEmits<{
  hover: [term: string | null]
  click: [term: string]
}>()

const descriptionRef = ref<HTMLElement | null>(null)

function setupDescription() {
  if (!descriptionRef.value) return
  applyTermColors(descriptionRef.value, props.getTermColor)
  enableTermAccess(descriptionRef.value)
  setupTermListeners(
    descriptionRef.value,
    (term) => emit('hover', term),
    (term) => emit('click', term)
  )
}

function updateActiveClass() {
  if (!descriptionRef.value) return
  for (const { el, term } of getTermElements(descriptionRef.value)) {
    el.classList.toggle('active', term === props.activeTerm)
  }
}

// Re-setup when description changes
watch(() => props.description, async () => {
  await nextTick()
  setupDescription()
  updateActiveClass()
}, { immediate: true })

// Re-apply colors when color scheme changes
watch(() => props.colors, () => {
  if (descriptionRef.value) applyTermColors(descriptionRef.value, props.getTermColor)
})

// Update active class when activeTerm changes
watch(() => props.activeTerm, updateActiveClass, { immediate: true })

onMounted(setupDescription)
</script>

<style scoped>
.static-description {
  margin-top: 1.75rem;
  font-size: 1.1875rem;
  line-height: 1.75;
  position: relative;
  z-index: 1;
  text-align: left;
  color: var(--text-primary);
}

.static-description :deep(p) {
  margin: 0;
  color: var(--text-primary);
}

.static-description :deep(p + p) {
  margin-top: 1.25rem;
}

.static-description :deep(a) {
  color: var(--text-secondary);
  text-decoration-thickness: 1px;
  text-underline-offset: 0.18em;
}

.static-description :deep(a:hover),
.static-description :deep(a:focus-visible) {
  color: var(--accent-color);
}

/* Linked phrases: colored text; the active one gets a highlighter-marker stroke */
.static-description :deep(span) {
  font-weight: 600;
  padding: 0 2px;
  border-radius: 3px;
  cursor: pointer;
  background-image: linear-gradient(
    transparent 58%,
    color-mix(in srgb, var(--term-color, currentColor) 0%, transparent) 58%
  );
  transition: background-image 0.15s ease;
}

.static-description :deep(span:hover),
.static-description :deep(span.active) {
  background-image: linear-gradient(
    transparent 64%,
    color-mix(in srgb, var(--term-color, currentColor) 30%, transparent) 64%,
    color-mix(in srgb, var(--term-color, currentColor) 30%, transparent) 94%,
    transparent 94%
  );
}

.static-description :deep(span:focus-visible) {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

@media (max-width: 768px) {
  .static-description {
    margin-top: 1.25rem;
    font-size: 1.0625rem;
    line-height: 1.65;
  }
}
</style>
