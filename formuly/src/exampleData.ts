// Worked examples ("Пример") for formula cards

import data from './data/examples.json'

export interface SolutionPart {
  latex?: string
  markdown?: string
}

export interface CardExample {
  id: string
  formulaIndex: number
  formula: string
  source: { kind: string; label: string; url: string | null }
  condition: string
  figures: string[]
  solution: {
    given: SolutionPart[]
    find: SolutionPart
    steps: SolutionPart[]
    answer: SolutionPart
  }
}

const examples = (data as { examples: Record<string, CardExample[]> }).examples

export function getExamples(cardId: string | undefined): CardExample[] {
  return cardId ? examples[cardId] ?? [] : []
}
