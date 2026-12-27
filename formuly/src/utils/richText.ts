// Definitions, conditions and notes support paragraphs, "- ..." lists,
// **bold**, $math$ (KaTeX) and unit lines recognized by UNIT_RE.

import katex from 'katex'
import { escapeHTML } from '../export/escape'

const UNIT_RE = /^(Единица|Единицы):\s*(.*)$/

function renderInline(text: string): string {
  const math: string[] = []
  const withTokens = text.replace(/\$([^$]+)\$/g, (_m, tex: string) => {
    let html: string
    try {
      html = katex.renderToString(tex, {
        displayMode: false,
        throwOnError: true,
        strict: false,
        trust: true,
      })
    } catch {
      html = escapeHTML(`$${tex}$`)
    }
    math.push(html)
    return `\u0000${math.length - 1}\u0000`
  })
  return escapeHTML(withTokens)
    // FIPI conditions keep a few inline tags: superscripts, subscripts, line breaks
    .replace(/&lt;(\/?)(sup|sub)&gt;/g, '<$1$2>')
    .replace(/&lt;br\s*\/?&gt;/g, '<br>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\u0000(\d+)\u0000/g, (_m, i: string) => math[Number(i)])
}

export function renderRichText(text: string): string {
  const html: string[] = []
  let para: string[] = []
  let list: string[] = []

  const flushPara = () => {
    if (para.length) html.push(`<p>${renderInline(para.join(' '))}</p>`)
    para = []
  }
  const flushList = () => {
    if (list.length) html.push(`<ul>${list.map((li) => `<li>${li}</li>`).join('')}</ul>`)
    list = []
  }

  let table: string[][] = []
  const flushTable = () => {
    if (!table.length) return
    const [head, ...body] = table
    const cells = (row: string[], tag: string) =>
      row.map((c) => `<${tag}>${renderInline(c)}</${tag}>`).join('')
    html.push(
      `<div class="table-wrap"><table><thead><tr>${cells(head, 'th')}</tr></thead>` +
        `<tbody>${body.map((r) => `<tr>${cells(r, 'td')}</tr>`).join('')}</tbody></table></div>`
    )
    table = []
  }

  for (const raw of text.split('\n')) {
    const line = raw.trim()
    // Markdown pipe table: | a | b |, separator rows | --- | are skipped
    if (/^\|.*\|$/.test(line)) {
      flushPara()
      flushList()
      const row = line.slice(1, -1).split('|').map((c) => c.trim())
      if (!row.every((c) => /^:?-{2,}:?$/.test(c))) table.push(row)
      continue
    }
    flushTable()
    if (!line) {
      flushPara()
      flushList()
      continue
    }
    const unit = line.match(UNIT_RE)
    if (unit) {
      flushPara()
      flushList()
      html.push(
        `<p class="unit"><span class="unit-label">${unit[1]}</span> <span class="unit-value">${renderInline(unit[2])}</span></p>`
      )
      continue
    }
    const item = line.match(/^-\s+(.*)$/)
    if (item) {
      flushPara()
      list.push(renderInline(item[1]))
      continue
    }
    flushList()
    para.push(line)
  }
  flushPara()
  flushList()
  flushTable()
  return html.join('')
}
