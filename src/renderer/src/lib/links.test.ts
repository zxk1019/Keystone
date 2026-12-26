import { describe, expect, it } from 'vitest'
import { linksIn } from './links'

describe('linksIn', () => {
  it('finds the web links, once each and without the punctuation after them', () => {
    const text = 'Mira https://a.com/x?y=1, y http://b.org.\nOtra vez https://a.com/x?y=1'
    expect(linksIn(text)).toEqual(['https://a.com/x?y=1', 'http://b.org'])
    expect(linksIn('看https://a.com/b，明天交')).toEqual(['https://a.com/b'])
  })

  it('ignores anything that is not a web link', () => {
    expect(linksIn('file:///C:/x javascript:alert(1) www.a.com')).toEqual([])
  })
})
