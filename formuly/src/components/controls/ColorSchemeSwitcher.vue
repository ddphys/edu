<template>
  <div class="palette" role="radiogroup" aria-label="Палитра">
    <button
      v-for="(scheme, key) in themedSchemes"
      :key="key"
      class="swatch"
      :class="{ active: key === modelValue }"
      role="radio"
      :aria-checked="key === modelValue"
      :aria-label="scheme.name"
      :title="scheme.name"
      @click="emit('update:modelValue', String(key))"
    >
      <span
        v-for="(c, i) in (dark ? scheme.dark : scheme.light).slice(0, 3)"
        :key="i"
        class="dot"
        :style="{ background: c }"
      ></span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { themedSchemes } from '../../utils/colorSchemes'

defineProps<{
  modelValue: string
  dark: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [key: string]
}>()
</script>

<style scoped>
.palette {
  display: flex;
  gap: 0.25rem;
  padding: 0.1875rem;
  border: 1px solid var(--border-color);
  border-radius: 999px;
  background: var(--bg-primary);
}

.swatch {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 0.3125rem 0.5rem;
  border: none;
  border-radius: 999px;
  background: transparent;
  cursor: pointer;
}

.swatch:hover {
  background: var(--bg-secondary);
}

.swatch.active {
  background: var(--accent-light);
  box-shadow: inset 0 0 0 1px var(--accent-color);
}

.swatch:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 1px;
}

.dot {
  width: 0.5625rem;
  height: 0.5625rem;
  border-radius: 50%;
}
</style>
