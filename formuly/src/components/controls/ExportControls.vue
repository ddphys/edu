<template>
  <div class="export-controls">
    <select
      v-model="selectedFormat"
      class="toolbar-select"
      title="Экспорт карточки"
      aria-label="Экспорт карточки"
      @change="handleExport"
    >
      <option value="" disabled>Экспорт</option>
      <option value="html">HTML</option>
      <option value="latex">LaTeX</option>
      <option value="beamer">Beamer</option>
      <option value="typst">Typst</option>
    </select>
  </div>
  <button class="toolbar-btn" title="Скопировать HTML карточки" @click="handleCopy">
    {{ copied ? "Скопировано" : "Копировать" }}
  </button>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { ParsedContent } from '../../utils/parser'
import type { ColorScheme, ExportFormat } from '../../export'

const props = defineProps<{
  parsedContent: ParsedContent | null
  colors: ColorScheme
}>()

const selectedFormat = ref('')
const copied = ref(false)

async function handleExport() {
  if (!selectedFormat.value || !props.parsedContent) return

  const { exportContent, getFileExtension } = await import('../../export')
  const format = selectedFormat.value as ExportFormat
  const content = exportContent(format, props.parsedContent, props.colors)
  const extension = getFileExtension(format)

  // Download file
  const blob = new Blob([content], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `equation.${extension}`
  a.click()
  URL.revokeObjectURL(url)

  // Reset select
  selectedFormat.value = ''
}

async function handleCopy() {
  if (!props.parsedContent) return

  const { exportContent } = await import('../../export')
  const content = exportContent('html', props.parsedContent, props.colors)

  try {
    await navigator.clipboard.writeText(content)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch (e) {
    console.error('Failed to copy:', e)
  }
}
</script>

<style scoped>
.export-controls {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.toolbar-select {
  font-family: var(--font-ui);
  font-size: 0.8125rem;
  padding: 0.25rem 0.5rem;
  border: 1px solid transparent;
  border-radius: 0.25rem;
  background-color: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  outline: none;
  transition: all 0.2s ease;
}

.toolbar-select:hover {
  background-color: var(--hover);
  color: var(--text-primary);
}

.toolbar-select:focus {
  border-color: var(--border-color);
  background-color: var(--bg-primary);
}

.toolbar-select option {
  background-color: var(--bg-primary);
  color: var(--text-primary);
}

.toolbar-btn {
  font-family: var(--font-ui);
  padding: 0.25rem 0.5rem;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.8125rem;
  cursor: pointer;
  border-radius: 0.25rem;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toolbar-btn:hover {
  background-color: var(--hover);
  color: var(--text-primary);
}
</style>
