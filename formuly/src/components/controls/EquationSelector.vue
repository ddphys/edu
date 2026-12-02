<template>
  <nav class="equation-selector" aria-label="Каталог карточек">
    <template v-for="section in visibleSections" :key="section.key">
      <h3 class="section-title">{{ section.title }}</h3>
      <button
        v-for="card in section.cards"
        :key="card.id"
        :class="{ active: card.id === currentId }"
        :style="{ '--sec': `var(--sec-${section.key})` }"
        :aria-current="card.id === currentId ? 'page' : undefined"
        @click="selectCard(card.id)"
      >
        <span class="card-id">{{ formatCardId(card.id) }}</span>
        <span class="card-title">{{ card.title }}</span>
      </button>
    </template>
  </nav>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from "vue";
import { cards, SECTIONS, NEW_CARD_ID, formatCardId, getCard } from "../../cards";

const props = defineProps<{
  currentId: string;
}>();

const emit = defineEmits<{
  change: [id: string];
}>();

const visibleSections = computed(() =>
  SECTIONS.map((section) => ({
    ...section,
    cards: cards.filter((c) => c.section === section.key && c.id !== NEW_CARD_ID),
  })).filter((section) => section.cards.length > 0)
);

function selectCard(id: string) {
  window.location.hash = id;
  if (id !== props.currentId) emit("change", id);
}

function idFromHash(): string {
  return window.location.hash.slice(1).toLowerCase();
}

function isKnown(id: string): boolean {
  return id === NEW_CARD_ID || !!getCard(id);
}

function firstCardId(): string {
  return cards.find((c) => c.id !== NEW_CARD_ID)?.id ?? NEW_CARD_ID;
}

function syncFromHash() {
  const id = idFromHash();
  const target = isKnown(id) ? id : firstCardId();
  if (target !== props.currentId) emit("change", target);
  if (!isKnown(id)) history.replaceState(null, "", `#${target}`);
}

onMounted(() => {
  syncFromHash();
  window.addEventListener("hashchange", syncFromHash);
});
onUnmounted(() => window.removeEventListener("hashchange", syncFromHash));
</script>

<style scoped>
.equation-selector {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.section-title {
  font-family: var(--font-ui);
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-weight: 600;
  color: var(--text-tertiary);
  margin: 1.25rem 0 0.375rem 0;
  padding-left: 0.625rem;
}

.section-title:first-child {
  margin-top: 0;
}

.equation-selector button {
  font-family: var(--font-ui);
  padding: 0.4375rem 0.625rem;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.875rem;
  cursor: pointer;
  text-align: left;
  border-radius: 8px;
  font-weight: 500;
  display: flex;
  gap: 0.625rem;
  align-items: baseline;
}

.card-id {
  flex: 0 0 2.125rem;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--text-tertiary);
}

.card-title {
  flex: 1;
  line-height: 1.35;
}

.equation-selector button:hover {
  background-color: var(--hover);
  color: var(--text-primary);
}

.equation-selector button:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: -2px;
}

.equation-selector button.active {
  background-color: color-mix(in srgb, var(--sec) 14%, transparent);
  color: var(--text-primary);
  font-weight: 600;
  box-shadow: inset 3px 0 0 var(--sec);
}

.equation-selector button.active .card-id {
  color: var(--text-primary);
}
</style>
