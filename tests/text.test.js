import { describe, expect, it } from 'vitest'
import { IMAGE_NAME, imageMarkup, parseInline, parseText, textFormulas, textImages } from '../src/content/text.js'

describe('Text markup', () => {
  it('parses inline and display formulas', () => {
    expect(parseInline('Find $x$ and $$y = 2$$ yourself')).toEqual([
      { type: 'text', value: 'Find ' },
      { type: 'math', value: 'x', display: false },
      { type: 'text', value: ' and ' },
      { type: 'math', value: 'y = 2', display: true },
      { type: 'text', value: ' yourself' },
    ])
  })

  it('starts a new paragraph at a blank line', () => {
    const blocks = parseText('First\nstill first\n\nSecond')
    expect(blocks.map((b) => b.type)).toEqual(['p', 'p'])
    expect(blocks[0].inline[0].value).toBe('First\nstill first')
  })

  it('parses image captions and widths', () => {
    expect(parseText('![Problem diagram](scheme-1.png)')).toEqual([{ type: 'image', name: 'scheme-1.png', caption: 'Problem diagram', width: null }])
    expect(parseText('![](a.svg|320)')).toEqual([{ type: 'image', name: 'a.svg', caption: '', width: 320 }])
  })

  it('splits a paragraph around an image', () => {
    const blocks = parseText('Before image ![Caption $v_0$](a.png) after image')
    expect(blocks.map((b) => b.type)).toEqual(['p', 'image', 'p'])
    expect(blocks[1]).toMatchObject({ name: 'a.png', caption: 'Caption $v_0$' })
    expect(blocks[2].inline[0].value).toBe('after image')
  })

  it('handles empty and non-string input', () => {
    expect(parseText('')).toEqual([])
    expect(parseText(undefined)).toEqual([])
    expect(parseText(null)).toEqual([])
  })

  it('lists images and formulas in text', () => {
    const text = 'See ![Fig. $a$](one.png) and ![](two.svg|100), where $b = 1$'
    expect(textImages(text)).toEqual(['one.png', 'two.svg'])
    expect(textFormulas(text).formulas.map((f) => f.src)).toEqual(['a', 'b = 1'])
    expect(textFormulas(text).strayDollar).toBe(false)
    expect(textFormulas('Price 5$').strayDollar).toBe(true)
  })

  it('requires Latin filenames with supported image extensions', () => {
    for (const ok of ['a.png', 'scheme-1.JPG', 'graph_2.svg', 'x.webp', 'foto.jpeg']) expect(IMAGE_NAME.test(ok)).toBe(true)
    for (const bad of ['чертёж.png', 'a b.png', 'a.bmp', '.png', 'a', '../a.png']) expect(IMAGE_NAME.test(bad)).toBe(false)
  })

  it('parses generated image markup', () => {
    expect(parseText(imageMarkup('a.png', 'Caption', 200))[0]).toEqual({ type: 'image', name: 'a.png', caption: 'Caption', width: 200 })
    expect(imageMarkup('a.png')).toBe('![](a.png)')
  })
})
