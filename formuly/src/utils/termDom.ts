/**
 * Utilities for handling interactive term elements in the DOM.
 * Used by both EquationDisplay (KaTeX) and DescriptionPanel (HTML).
 *
 * Events are delegated to the container, so re-rendering the content inside
 * never duplicates listeners (a double "click" would toggle a pin on and off).
 */

/** Extract term name from element's classList (e.g., "term-exponential" → "exponential") */
export function getTermName(element: Element): string | null {
  const termClass = Array.from(element.classList).find(c => c.startsWith('term-'))
  return termClass?.replace('term-', '') ?? null
}

/** Find all term elements in a container with their term names */
export function getTermElements(container: HTMLElement): Array<{ el: HTMLElement; term: string }> {
  return Array.from(container.querySelectorAll('[class*="term-"]'))
    .map(el => ({ el: el as HTMLElement, term: getTermName(el) }))
    .filter((x): x is { el: HTMLElement; term: string } => x.term !== null)
}

/** Apply colors to all term elements in container */
export function applyTermColors(container: HTMLElement, getColor: (term: string) => string): void {
  for (const { el, term } of getTermElements(container)) {
    const color = getColor(term)
    el.style.color = color
    el.style.setProperty('--term-color', color)
  }
}

/** Nearest term element at or above the event target, stopping at the container */
function findTerm(target: EventTarget | null, container: HTMLElement): string | null {
  let node: Element | null = target instanceof Element ? target : null
  while (node && node !== container) {
    const term = getTermName(node)
    if (term) return term
    node = node.parentElement
  }
  return null
}

const bound = new WeakSet<HTMLElement>()

/**
 * Setup hover/click/keyboard handlers for all term elements inside a container.
 * Safe to call many times: handlers are attached to the container only once.
 * Enter or Space on a focused term acts like a click; focus acts like hover.
 */
export function setupTermListeners(
  container: HTMLElement,
  onHover: (term: string | null) => void,
  onClick: (term: string) => void
): void {
  if (bound.has(container)) return
  bound.add(container)

  container.addEventListener('mouseover', (e) => onHover(findTerm(e.target, container)))
  container.addEventListener('mouseleave', () => onHover(null))

  container.addEventListener('click', (e) => {
    const term = findTerm(e.target, container)
    if (!term) return
    e.stopPropagation()
    onClick(term)
  })

  container.addEventListener('focusin', (e) => {
    const term = findTerm(e.target, container)
    if (term) onHover(term)
  })
  container.addEventListener('focusout', () => onHover(null))

  container.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    const term = findTerm(e.target, container)
    if (!term) return
    e.preventDefault()
    e.stopPropagation()
    onClick(term)
  })
}

/** Make term elements reachable and operable from the keyboard */
export function enableTermAccess(container: HTMLElement): void {
  for (const { el } of getTermElements(container)) {
    el.setAttribute('tabindex', '0')
    el.setAttribute('role', 'button')
  }
}

/** Set pointer-events on term elements (needed for KaTeX which nests many spans) */
export function enableTermPointerEvents(container: HTMLElement): void {
  container.querySelectorAll('[class*="term-"]').forEach((el) => {
    const htmlEl = el as HTMLElement
    htmlEl.style.pointerEvents = 'auto'
    htmlEl.style.cursor = 'pointer'
  })
}
