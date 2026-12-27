import { createContext, useContext } from 'react'
import katex from 'katex'
import { parseInline, parseText } from '../content/text.js'

// Render the markup defined in content/text.js.
// Support $...$ and $$...$$ formulas, **bold**, paragraphs and captioned images ![Caption](file.png).

// Image lookup takes a filename and returns { src, w, h } or null for a missing image.
// Read course images on the course page and draft images in the editor.
export const ImagesContext = createContext(() => null)

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function renderInline(inline) {
  return inline
    .map((part) =>
      part.type === 'math'
        ? katex.renderToString(part.value, { displayMode: part.display, throwOnError: false })
        : escapeHtml(part.value).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br/>'),
    )
    .join('')
}

// Reserve space for a captioned image using its stored dimensions before it loads.
// This prevents layout shifts. Keep the image within its container.
function Figure({ block, eager }) {
  const info = useContext(ImagesContext)(block.name)
  if (!info) return <div className="figure figure--missing">Картинка «{block.name}» не найдена</div>
  const width = block.width ?? Math.min(info.w, 640)
  return (
    <figure className="figure" style={{ '--fig-w': `${width}px` }}>
      <img src={info.src} width={info.w} height={info.h} alt={block.caption.replace(/\$/g, '')} loading={eager ? 'eager' : 'lazy'} decoding="async" />
      {block.caption && <figcaption dangerouslySetInnerHTML={{ __html: renderInline(parseInline(block.caption)) }} />}
    </figure>
  )
}

// eager loads images immediately for printing instead of waiting for them to scroll into view.
export default function MathText({ text, className = '', eager = false }) {
  return (
    <div className={`math ${className}`}>
      {parseText(text).map((block, i) =>
        block.type === 'image' ? (
          <Figure key={i} block={block} eager={eager} />
        ) : (
          <p key={i} dangerouslySetInnerHTML={{ __html: renderInline(block.inline) }} />
        ),
      )}
    </div>
  )
}
