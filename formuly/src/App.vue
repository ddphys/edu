<template>
  <div class="app-shell">
    <!-- Mobile Header -->
    <header class="mobile-header">
      <button class="chip-btn" :aria-expanded="mobileMenuOpen" @click="mobileMenuOpen = !mobileMenuOpen">
        <span class="icon" aria-hidden="true">☰</span> Разделы
      </button>
      <div class="mobile-controls">
        <ColorSchemeSwitcher v-model="schemeKey" :dark="isDark" />
        <button class="icon-btn" :aria-label="themeLabel" :title="themeLabel" @click="toggleTheme">
          <svg v-if="isDark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></svg>
        </button>
      </div>
    </header>

    <!-- Left Sidebar -->
    <aside class="sidebar" :class="{ 'mobile-open': mobileMenuOpen }">
      <div class="mobile-close-header">
        <h2>Разделы</h2>
        <button class="close-btn" aria-label="Закрыть" @click="mobileMenuOpen = false">✕</button>
      </div>
      <div class="brand">
        <a href="../" class="back-link">К курсам ddphys</a>
        <span class="brand-name">Формулы</span>
        <span class="brand-sub">физика · ЕГЭ</span>
      </div>
      <EquationSelector
        :current-id="currentId"
        @change="
          loadCard($event);
          mobileMenuOpen = false;
        "
      />
    </aside>

    <!-- Main Content -->
    <main class="main-content">
      <div class="topbar">
        <ColorSchemeSwitcher v-model="schemeKey" :dark="isDark" />
        <button class="icon-btn" :aria-label="themeLabel" :title="themeLabel" @click="toggleTheme">
          <svg v-if="isDark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></svg>
        </button>
      </div>
      <CentralPanel
        v-if="parsedContent"
        :content="parsedContent"
        :colors="colorScheme"
        :card-id="currentId"
      />
    </main>

    <!-- Editor Sidebar -->
    <aside
      class="editor-sidebar"
      :class="{ collapsed: editorCollapsed, 'mobile-open': mobileEditorOpen }"
    >
      <div class="mobile-close-header">
        <span class="edit-label">РЕДАКТОР</span>
        <button class="close-btn" aria-label="Закрыть" @click="mobileEditorOpen = false">✕</button>
      </div>
      <div class="editor-toolbar">
        <button
          class="toolbar-btn toggle-btn desktop-only"
          :title="editorCollapsed ? 'Показать редактор' : 'Скрыть редактор'"
          :aria-label="editorCollapsed ? 'Показать редактор' : 'Скрыть редактор'"
          :aria-expanded="!editorCollapsed"
          @click="setEditorCollapsed(!editorCollapsed)"
        >
          <span class="icon">{{ editorCollapsed ? "◀" : "▶" }}</span>
          <span v-if="editorCollapsed" class="edit-label vertical">РЕДАКТОР</span>
        </button>
        <template v-if="!editorCollapsed">
          <ExportControls
            :parsed-content="parsedContent"
            :colors="colorScheme"
          />
          <a class="toolbar-link" href="#new" title="Черновик новой карточки">Новая формула</a>
          <button
            v-if="hasDraft"
            class="toolbar-btn"
            title="Вернуть исходный текст карточки"
            @click="resetDraft"
          >
            Сбросить правки
          </button>
          <a
            href="https://github.com/stared/equations-explained-colorfully/blob/main/README.md#content-format"
            class="toolbar-link"
            target="_blank"
            rel="noopener"
            >Справка</a
          >
        </template>
      </div>
      <div class="editor-container">
        <MarkdownEditor v-model="markdown" :colors="colorScheme" />
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { resolveScheme, themedSchemes, DEFAULT_SCHEME_KEY } from "./utils/colorSchemes";
import { parseContent } from "./utils/parser";
import { getCard } from "./cards";

// Components
import CentralPanel from "./components/CentralPanel.vue";
import EquationSelector from "./components/controls/EquationSelector.vue";
import ColorSchemeSwitcher from "./components/controls/ColorSchemeSwitcher.vue";
import ExportControls from "./components/controls/ExportControls.vue";
import MarkdownEditor from "./components/MarkdownEditor.vue";

// --- Small helpers for per-viewer preferences (may be unavailable) ---
function readPref(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writePref(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable: the choice lasts until reload
  }
}

// Core state
const currentId = ref("");
const markdown = ref("");
const hasDraft = ref(false);
const mobileMenuOpen = ref(false);
const mobileEditorOpen = ref(false);

// Editor: hidden by default, students mostly read
const editorCollapsed = ref(readPref("formuly-editor") !== "open");
function setEditorCollapsed(value: boolean) {
  editorCollapsed.value = value;
  writePref("formuly-editor", value ? null : "open");
}

// Palette
const savedScheme = readPref("formuly-palette");
const schemeKey = ref(savedScheme && themedSchemes[savedScheme] ? savedScheme : DEFAULT_SCHEME_KEY);
watch(schemeKey, (key) => writePref("formuly-palette", key));

// Theme: the root data-theme attribute wins, otherwise the system setting
const isDark = ref(false);
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
function syncTheme() {
  const explicit = document.documentElement.dataset.theme;
  isDark.value = explicit ? explicit === "dark" : darkQuery.matches;
}
function toggleTheme() {
  const next = isDark.value ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  writePref("formuly-theme", next);
}
const themeLabel = computed(() => (isDark.value ? "Светлая тема" : "Тёмная тема"));

let themeObserver: MutationObserver | null = null;
syncTheme();
onMounted(() => {
  darkQuery.addEventListener("change", syncTheme);
  themeObserver = new MutationObserver(syncTheme);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
});
onUnmounted(() => {
  darkQuery.removeEventListener("change", syncTheme);
  themeObserver?.disconnect();
});

const colorScheme = computed(() => resolveScheme(schemeKey.value, isDark.value));

// Last text that parsed without throwing: a broken edit keeps the previous preview
let lastGood: ReturnType<typeof parseContent> | null = null;
const parsedContent = computed(() => {
  if (!markdown.value.trim()) return lastGood;
  try {
    lastGood = parseContent(markdown.value);
  } catch {
    // keep lastGood
  }
  return lastGood;
});

// Local drafts: edits are kept in this browser only
const draftKey = (id: string) => `formuly-draft:${id}`;

function sameText(a: string, b: string): boolean {
  return a.trimEnd() === b.trimEnd();
}

function loadCard(id: string) {
  const card = getCard(id);
  if (!card) return;
  currentId.value = id;
  const draft = readPref(draftKey(id));
  markdown.value = draft ?? card.content;
  hasDraft.value = draft !== null && !sameText(draft, card.content);
}

function resetDraft() {
  const card = getCard(currentId.value);
  if (!card) return;
  writePref(draftKey(card.id), null);
  hasDraft.value = false;
  markdown.value = card.content;
}

watch(markdown, (text) => {
  const card = getCard(currentId.value);
  if (!card) return;
  if (sameText(text, card.content)) {
    writePref(draftKey(card.id), null);
    hasDraft.value = false;
  } else {
    writePref(draftKey(card.id), text);
    hasDraft.value = true;
  }
});

// Test helpers for Playwright
if (typeof window !== "undefined") {
  (window as any).__testHelpers = {
    parsedContent: () => parsedContent.value,
    generateExport: async (format: any) => {
      const { exportContent } = await import("./export");
      if (!parsedContent.value) return "";
      return exportContent(format, parsedContent.value, colorScheme.value);
    },
  };
}
</script>

<style>
/*
  Layout: catalog | card (formula on squared paper) | collapsible editor.
  Light theme = school notebook, dark theme = chalkboard.
*/
:root {
  --bg-page: #fbfcfe;
  --bg-primary: #ffffff;
  --bg-secondary: #f3f5f9;
  --bg-tertiary: #e8ecf3;
  --surface-raised: #ffffff;
  --hover: rgba(27, 33, 48, 0.05);
  --text-primary: #1b2130;
  --text-secondary: #4a5263;
  --text-tertiary: #6f7789;
  --accent-color: #2f4fd6;
  --sec-m: #2f5fd6;
  --sec-t: #1f9d5c;
  --sec-e: #d99a00;
  --sec-q: #d9453f;
  --accent-ink: #2440b8;
  --accent-hover: #2440b8;
  --accent-light: #e9edfd;
  --border-color: #e2e6ee;
  --border-strong: #c9d0dd;
  --border-hover: #c9d0dd;
  --card: #ffffff;
  --card-ink: #1b2130;
  --grid: rgba(47, 79, 214, 0.075);
  --margin-line: rgba(220, 70, 70, 0.35);
  --note-bg: #fff8e8;
  --note-line: #e0a93a;
  --ink: #2340c2;
  --ink-line: rgba(35, 64, 194, 0.55);
  --ink-red: #d33a3a;
  --font-hand: "Caveat", "Segoe Print", "Comic Sans MS", cursive;
  --success: #10b981;
  --danger: #c62828;
  --font-ui: "Golos Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
    Helvetica, Arial, sans-serif;
  --font-math: var(--font-ui);
  --font-mono: "JetBrains Mono", "Menlo", "Monaco", "Consolas",
    "Liberation Mono", "Courier New", monospace;
  --sidebar-width: 280px;
  --editor-width: 500px;
  color-scheme: light;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg-page: #0f1412;
    --bg-primary: #141b18;
    --bg-secondary: #0c110f;
    --bg-tertiary: #1d2622;
    --surface-raised: #18211d;
    --hover: rgba(236, 233, 225, 0.06);
    --text-primary: #ece9e1;
    --text-secondary: #b9bdb3;
    --text-tertiary: #868e84;
    --accent-color: #f0cf6a;
    --sec-m: #7aa2ff;
    --sec-t: #4fd08a;
    --sec-e: #f0cf6a;
    --sec-q: #ff8a80;
    --accent-ink: #f4d982;
    --accent-hover: #f4d982;
    --accent-light: rgba(240, 207, 106, 0.12);
    --border-color: #25302b;
    --border-strong: #3a4842;
    --border-hover: #3a4842;
    --card: #1b2622;
    --card-ink: #ece9e1;
    --grid: rgba(236, 233, 225, 0.05);
    --margin-line: rgba(255, 130, 120, 0.3);
    --note-bg: rgba(240, 207, 106, 0.07);
    --note-line: #b8973f;
    --ink: #a9c8ff;
    --ink-line: rgba(236, 233, 225, 0.45);
    --ink-red: #ff8f86;
    --danger: #ff8a80;
    color-scheme: dark;
  }
}

:root[data-theme="dark"] {
  --bg-page: #0f1412;
  --bg-primary: #141b18;
  --bg-secondary: #0c110f;
  --bg-tertiary: #1d2622;
  --surface-raised: #18211d;
  --hover: rgba(236, 233, 225, 0.06);
  --text-primary: #ece9e1;
  --text-secondary: #b9bdb3;
  --text-tertiary: #868e84;
  --accent-color: #f0cf6a;
  --sec-m: #7aa2ff;
  --sec-t: #4fd08a;
  --sec-e: #f0cf6a;
  --sec-q: #ff8a80;
  --accent-ink: #f4d982;
  --accent-hover: #f4d982;
  --accent-light: rgba(240, 207, 106, 0.12);
  --border-color: #25302b;
  --border-strong: #3a4842;
  --border-hover: #3a4842;
  --card: #1b2622;
  --card-ink: #ece9e1;
  --grid: rgba(236, 233, 225, 0.05);
  --margin-line: rgba(255, 130, 120, 0.3);
  --note-bg: rgba(240, 207, 106, 0.07);
  --note-line: #b8973f;
  --ink: #a9c8ff;
  --ink-line: rgba(236, 233, 225, 0.45);
  --ink-red: #ff8f86;
  --danger: #ff8a80;
  color-scheme: dark;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html,
body {
  height: 100%;
}

body {
  font-family: var(--font-math);
  background-color: var(--bg-page);
  color: var(--text-primary);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  overflow: hidden;
}

/* index.html mounts the app into #app; the layout lives on .app-shell */
#app {
  height: 100%;
}

.app-shell {
  display: flex;
  height: 100%;
  width: 100%;
  overflow: hidden;
}

/* Icon buttons (theme toggle) */
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.125rem;
  height: 2.125rem;
  border: 1px solid var(--border-color);
  border-radius: 999px;
  background: var(--bg-primary);
  color: var(--text-secondary);
  cursor: pointer;
}

.icon-btn:hover {
  color: var(--text-primary);
  border-color: var(--border-strong);
}

.icon-btn svg {
  width: 1rem;
  height: 1rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* Sidebar */
.sidebar {
  width: var(--sidebar-width);
  min-width: var(--sidebar-width);
  background-color: var(--bg-secondary);
  border-right: 1px solid var(--border-color);
  padding: 1.5rem 0.875rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.brand {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0 0.625rem;
  margin-bottom: 1.75rem;
}

.back-link { color: inherit; font-size: .875rem; }
.brand-name {
  font-family: var(--font-math);
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text-primary);
}

.brand-sub {
  font-family: var(--font-ui);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--text-tertiary);
}

.sidebar h2 {
  font-family: var(--font-ui);
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 600;
  color: var(--text-tertiary);
}

/* Main Content */
.main-content {
  flex: 1;
  min-width: 0;
  padding: 1.25rem 3rem 3rem 3rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.topbar {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1.5rem;
}

/* Editor Sidebar */
.editor-sidebar {
  width: var(--editor-width);
  min-width: var(--editor-width);
  background-color: var(--bg-primary);
  border-left: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  transition: width 0.25s ease, min-width 0.25s ease;
  overflow: hidden;
  z-index: 20;
}

.editor-sidebar.collapsed {
  width: 44px;
  min-width: 44px;
  background-color: var(--bg-secondary);
}

.editor-toolbar {
  display: flex;
  gap: 0.5rem;
  padding: 0.625rem 0.75rem;
  border-bottom: 1px solid var(--border-color);
  background-color: var(--bg-secondary);
  align-items: center;
  min-height: 48px;
  flex-wrap: wrap;
}

.editor-sidebar.collapsed .editor-toolbar {
  flex-direction: column;
  padding: 0.75rem 0;
  height: 100%;
  border-bottom: none;
}

.toolbar-btn {
  font-family: var(--font-ui);
  padding: 0.25rem 0.5rem;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.8125rem;
  cursor: pointer;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toolbar-btn:hover {
  background-color: var(--hover);
  color: var(--text-primary);
}

.toolbar-btn:focus-visible,
.toolbar-link:focus-visible,
.chip-btn:focus-visible,
.icon-btn:focus-visible,
.close-btn:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 1px;
}

.toolbar-btn .icon {
  font-size: 0.75rem;
}

.toggle-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.625rem;
  padding: 0.5rem 0.25rem;
}

.edit-label {
  font-family: var(--font-ui);
  font-size: 0.6875rem;
  line-height: 1.2;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.edit-label.vertical {
  writing-mode: vertical-rl;
}

.toolbar-link {
  font-family: var(--font-ui);
  font-size: 0.8125rem;
  color: var(--text-secondary);
  text-decoration: none;
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
}

.toolbar-link:hover {
  background-color: var(--hover);
  color: var(--text-primary);
}

.editor-sidebar.collapsed .editor-container {
  display: none;
}

.editor-container {
  flex: 1;
  overflow: auto;
  padding: 1.25rem 1.5rem;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  line-height: 1.6;
  background-color: var(--bg-primary);
  color: var(--text-primary);
}

/* Mobile Header */
.mobile-header {
  display: none;
  height: 52px;
  background-color: var(--bg-page);
  border-bottom: 1px solid var(--border-color);
  padding: 0 0.75rem;
  align-items: center;
  justify-content: space-between;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 40;
  gap: 0.5rem;
}

.mobile-controls {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

.chip-btn {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  height: 2.125rem;
  padding: 0 0.75rem;
  border: 1px solid var(--border-color);
  border-radius: 999px;
  background: var(--bg-primary);
  color: var(--text-primary);
  font-family: var(--font-ui);
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  flex-shrink: 0;
}

.mobile-close-header {
  display: none;
  padding: 0 0.25rem 1rem;
  border-bottom: 1px solid var(--border-color);
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1rem;
}

.close-btn {
  background: transparent;
  border: none;
  font-size: 1.25rem;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 0.25rem;
}

/* Responsive */
@media (max-width: 768px) {
  body {
    overflow: auto;
    overflow-x: hidden;
  }

  #app {
    height: auto;
    min-height: 100%;
  }

  .app-shell {
    flex-direction: column;
    height: auto;
    min-height: 100%;
    overflow: visible;
    padding-top: 52px; /* Space for mobile header */
  }

  .mobile-header {
    display: flex;
  }

  .topbar {
    display: none;
  }

  .mobile-close-header {
    display: flex;
  }

  .desktop-only {
    display: none;
  }

  .brand {
    display: none;
  }

  .sidebar {
    position: fixed;
    inset: 0;
    z-index: 100;
    width: 100%;
    max-width: 100%;
    min-width: 100%;
    height: 100%;
    padding: 1rem;
    transform: translateX(-100%);
    transition: transform 0.25s ease;
    border-right: none;
  }

  .sidebar.mobile-open {
    transform: translateX(0);
  }

  .main-content {
    padding: 1.25rem 1rem 2rem 1rem;
    overflow: visible;
  }

  /* the editor is a desktop tool */
  .editor-sidebar {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .editor-sidebar,
  .sidebar {
    transition: none;
  }
}
</style>
