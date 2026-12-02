import type { ColorScheme } from '../export'

export interface ThemedScheme {
  name: string
  light: string[]
  dark: string[]
}

// Palettes for the light ("тетрадь") and dark ("доска") themes
export const themedSchemes: Record<string, ThemedScheme> = {
  vibrant: {
    name: 'Яркая',
    light: [
      '#7c3aed', '#059669', '#db2777', '#2563eb', '#dc2626', '#0891b2', '#d97706',
      '#9333ea', '#0d9488', '#65a30d', '#4f46e5', '#ea580c',
    ],
    dark: [
      '#b69cff', '#4ade80', '#f472b6', '#7cb4ff', '#ff8a7a', '#22d3ee', '#fcd34d',
      '#d8a4ff', '#5eead4', '#bef264', '#a5b4fc', '#fdba74',
    ],
  },
  accessible: {
    name: 'Доступная',
    light: [
      '#0072B2', '#D55E00', '#009E73', '#882255', '#B07800', '#3A8DC0', '#7A6F00',
      '#000000', '#6B6B6B', '#4B0082', '#8B4513', '#2F4F4F',
    ],
    dark: [
      '#56B4E9', '#FF9F4A', '#2ED3A8', '#E58BC4', '#F0E442', '#9CC9FF', '#FFC27A',
      '#ECE9E1', '#B5B5B5', '#C3A6FF', '#E0B07A', '#9FD0D0',
    ],
  },
  contrast: {
    name: 'Высокий контраст',
    light: [
      '#0050A0', '#B32400', '#007A60', '#7A1FB0', '#B0004F', '#806600', '#C24A00',
      '#005200', '#55007F', '#7A4F1F', '#1F4F80', '#552255',
    ],
    dark: [
      '#7FC0FF', '#FF8C66', '#3FEBC0', '#D49CFF', '#FF77B4', '#FFE066', '#FFA04D',
      '#8CF08C', '#C79CFF', '#F0C08A', '#9CC8F0', '#E8A8E8',
    ],
  },
  nocolor: {
    name: 'Без цвета',
    light: Array(12).fill('#1b2130'),
    dark: Array(12).fill('#ece9e1'),
  },
}

export const DEFAULT_SCHEME_KEY = 'vibrant'

/** Colors for the current theme, in the shape the renderers and exports expect */
export function resolveScheme(key: string, dark: boolean): ColorScheme {
  const scheme = themedSchemes[key] ?? themedSchemes[DEFAULT_SCHEME_KEY]
  return { name: scheme.name, colors: dark ? scheme.dark : scheme.light }
}

// Kept for exports and tests that expect plain schemes
export const colorSchemes: Record<string, ColorScheme> = Object.fromEntries(
  Object.entries(themedSchemes).map(([key, s]) => [key, { name: s.name, colors: s.light }])
)

export const defaultScheme = colorSchemes[DEFAULT_SCHEME_KEY]

// Get color for a term - returns fallback if not found
export function getTermColor(term: string, termOrder: string[], scheme: ColorScheme): string {
  const index = termOrder.indexOf(term)
  if (index === -1) return '#000000'
  return scheme.colors[index] ?? '#000000'
}

// Build term→color map for O(1) lookups (use in computed properties)
export function buildTermColorMap(termOrder: string[], scheme: ColorScheme): Map<string, string> {
  return new Map(
    termOrder.map((term, i) => [term, scheme.colors[i] ?? '#000000'])
  )
}
