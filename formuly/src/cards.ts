// Each Markdown file in src/examples defines one card. Its filename gives the card ID.

import { parseContent } from './utils/parser'

export interface Section {
  key: string
  title: string
}

export interface CardInfo {
  id: string
  title: string
  content: string
  section: string
}

export const SECTIONS: Section[] = [
  { key: 'm', title: 'Механика' },
  { key: 't', title: 'МКТ и термодинамика' },
  { key: 'e', title: 'Электродинамика, включая оптику' },
  { key: 'q', title: 'Атомная и квантовая физика' },
]

export const NEW_CARD_ID = 'new'

const files = import.meta.glob('./examples/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function sectionIndex(id: string): number {
  const i = SECTIONS.findIndex((s) => s.key === id[0])
  return i === -1 ? SECTIONS.length : i
}

export const cards: CardInfo[] = Object.entries(files)
  .map(([path, content]) => {
    const id = (path.split('/').pop() || '').replace(/\.md$/, '')
    return { id, title: parseContent(content).title, content, section: id[0] }
  })
  .sort((a, b) => {
    if (a.id === NEW_CARD_ID) return -1
    if (b.id === NEW_CARD_ID) return 1
    return (
      sectionIndex(a.id) - sectionIndex(b.id) ||
      a.id.localeCompare(b.id, 'en', { numeric: true })
    )
  })

export function getCard(id: string): CardInfo | undefined {
  return cards.find((c) => c.id === id)
}

export function formatCardId(id: string): string {
  return id.toUpperCase()
}

export function sectionTitle(id: string): string {
  return SECTIONS.find((s) => s.key === id[0])?.title ?? ''
}
