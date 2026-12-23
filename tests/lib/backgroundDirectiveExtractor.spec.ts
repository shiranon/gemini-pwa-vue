import { describe, expect, it } from 'bun:test'
import { findBackgroundDirective } from '~/lib/backgroundDirectiveExtractor'

describe('findBackgroundDirective', () => {
  it('本文から背景ディレクティブを取り出す', () => {
    expect(findBackgroundDirective('森に入った。(!BG: background/屋外/森)')).toEqual({ categoryName: '屋外', imageName: '森' })
    expect(findBackgroundDirective('# 章 (!BG :background/屋外/森)')).toEqual({ categoryName: '屋外', imageName: '森' })
  })

  it.each(['', '   ', 'ディレクティブなし', '(!BG: background/屋外)', '```\n(!BG: background/屋外/森)\n```'])('ディレクティブがない本文 %j では null を返す', (content) => {
    expect(findBackgroundDirective(content)).toBeNull()
  })

  it('強調・引用・リストの中からも取り出す', () => {
    const expected = { categoryName: '屋外', imageName: '森' }
    expect(findBackgroundDirective('**夜の森 (!BG: background/屋外/森)**')).toEqual(expected)
    expect(findBackgroundDirective('> 引用 (!BG: background/屋外/森)')).toEqual(expected)
    expect(findBackgroundDirective('- 項目 (!BG: background/屋外/森)')).toEqual(expected)
  })

  it('同じ段落に複数ある場合は最後のものを使う', () => {
    expect(findBackgroundDirective('(!BG: background/屋外/森) から (!BG: background/屋内/城)')?.imageName).toBe('城')
  })

  it('段落が分かれている場合は最初の段落のものを使う', () => {
    expect(findBackgroundDirective('(!BG: background/屋外/森)\n\n(!BG: background/屋内/城)')?.imageName).toBe('森')
    expect(findBackgroundDirective('- (!BG: background/屋外/森)\n- (!BG: background/屋内/城)')?.imageName).toBe('森')
  })

  it('強調の中のものは、同じ段落の地の文より優先する', () => {
    expect(findBackgroundDirective('**(!BG: background/屋外/森)** と (!BG: background/屋内/城)')?.imageName).toBe('森')
  })

  it('入れ子が深すぎる場合は探さない', () => {
    expect(findBackgroundDirective('> > (!BG: background/屋外/森)', 2)?.imageName).toBe('森')
    expect(findBackgroundDirective('> > (!BG: background/屋外/森)', 1)).toBeNull()
  })
})
