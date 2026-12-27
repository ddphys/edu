import Progress from './Progress.jsx'

// Use a colored header with a large title for the catalog, course and lesson.
// Follow a periodic table cell layout with a small label, large title and data rows below.
// On phones, keep only the title in a narrow colored strip (poster__head).
// Place the description and teacher below on white. Hide topics, numbers and cover.
// back — { href, text } for the back link. Omit in preview.
// label — small top label such as “Lesson 1”
// mark — large background symbol such as the lesson number
// facts — numbers below the title as [{ value, label }]
// aside — image to the right, typically the course cover
// done — all tasks solved. Show a green header with a background check mark.
// progress — { value, max, label } for the green bar below the numbers or a thin strip at the header bottom on phones.
// Pass other content, including the description and teacher, as children.
export default function Poster({ back, label, mark, title, facts = [], aside, done = false, progress = null, className = '', children }) {
  const long = String(title ?? '').length > 34
  return (
    <header className={`poster ${done ? 'poster--done' : ''} ${className}`}>
      {done ? (
        <svg className="poster__mark poster__mark--check" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <path d="M6 52 36 82 94 20" fill="none" stroke="currentColor" strokeWidth="19" />
        </svg>
      ) : (
        mark != null && (
          <span className="poster__mark" aria-hidden="true">
            {mark}
          </span>
        )
      )}
      <div className="poster__head">
        {(back || label) && (
          <div className="poster__top">
            {back && (
              <a className="poster__back" href={back.href}>
                ← {back.text}
              </a>
            )}
            {label && <span className="poster__label">{label}</span>}
          </div>
        )}
        <h1 className={`poster__title ${long ? 'poster__title--long' : ''}`}>{title}</h1>
        {progress && <Progress className="pbar--poster poster__progress poster__progress--thin" {...progress} />}
      </div>
      <div className={`poster__body ${aside ? 'poster__body--aside' : ''}`}>
        <div className="poster__main">
          {children}
          {facts.length > 0 && (
            <dl className="poster__facts">
              {facts.map((f) => (
                <div key={f.label} className="poster__fact">
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {progress && <Progress className="pbar--poster poster__progress" {...progress} />}
        </div>
        {aside && <div className="poster__aside">{aside}</div>}
      </div>
    </header>
  )
}
