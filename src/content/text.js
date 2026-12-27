// Parse problem statements, hints, solutions and answer choices. Use $...$ for inline LaTeX,
// $$...$$ for display math and **bold** for emphasis. Blank lines start paragraphs. Single
// newlines break lines. Use ![Caption](file.png) for images or ![Caption](file.png|320) to specify
// width in pixels. components/Math.jsx renders the parsed parts. Validation checks those same
// parts for broken formulas and images.

const IMAGE = /!\[([^\]\n]*)\]\(([^)\s|]+)(?:\|(\d+))?\)/g
const MATH = /(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/g

// Image filenames allow Latin letters, digits, dots, hyphens and underscores.
export const IMAGE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(png|jpe?g|gif|webp|svg)$/i

// Split a string into plain text and formulas.
export function parseInline(text) {
  return String(text ?? '')
    .split(MATH)
    .filter(Boolean)
    .map((p) => {
      if (p.startsWith('$$') && p.length > 4) return { type: 'math', value: p.slice(2, -2), display: true }
      if (p.startsWith('$') && p.endsWith('$') && p.length > 2) return { type: 'math', value: p.slice(1, -1), display: false }
      return { type: 'text', value: p }
    })
}

// Parse text into paragraphs { type: 'p', inline } and images { type: 'image', name, caption, width }.
export function parseText(text) {
  const blocks = []
  const pushText = (s) => {
    const t = s.trim()
    if (t) blocks.push({ type: 'p', inline: parseInline(t) })
  }
  for (const para of String(text ?? '').split(/\n\s*\n/)) {
    let last = 0
    for (const m of para.matchAll(IMAGE)) {
      pushText(para.slice(last, m.index))
      blocks.push({ type: 'image', name: m[2], caption: m[1].trim(), width: m[3] ? Number(m[3]) : null })
      last = m.index + m[0].length
    }
    pushText(para.slice(last))
  }
  return blocks
}

// List all image filenames referenced in the text.
export const textImages = (text) => parseText(text).filter((b) => b.type === 'image').map((b) => b.name)

// Extract formulas, including those in image captions, and fragments with an unmatched $.
export function textFormulas(text) {
  const formulas = []
  let strayDollar = false
  const scan = (inline) => {
    for (const part of inline) {
      if (part.type === 'math') formulas.push({ src: part.value, display: part.display })
      else if (part.value.includes('$')) strayDollar = true
    }
  }
  for (const b of parseText(text)) scan(b.type === 'p' ? b.inline : parseInline(b.caption))
  return { formulas, strayDollar }
}

// Image markup for insertion into text
export const imageMarkup = (name, caption = '', width) => `![${caption}](${name}${width ? `|${width}` : ''})`
