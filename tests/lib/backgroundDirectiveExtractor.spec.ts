import { describe, expect, it } from 'bun:test'
import { backgroundDirectiveExtractor } from '~/lib/backgroundDirectiveExtractor'

const extract = (content: string, maxDepth?: number) => backgroundDirectiveExtractor({ maxDepth }).extractDirectiveFromContent(content)

describe('backgroundDirectiveExtractor', () => {
  it('本文から背景ディレクティブを取り出す', () => {
    expect(extract('森に入った。(!BG: background/屋外/森)')).toEqual({ categoryName: '屋外', imageName: '森' })
    expect(extract('# 章 (!BG :background/屋外/森)')).toEqual({ categoryName: '屋外', imageName: '森' })
  })

  it.each(['', '   ', 'ディレクティブなし', '(!BG: background/屋外)', '```\n(!BG: background/屋外/森)\n```'])('ディレクティブがない本文 %j では null を返す', (content) => {
    expect(extract(content)).toBeNull()
  })

  it('強調・引用・リストの中からも取り出す', () => {
    const expected = { categoryName: '屋外', imageName: '森' }
    expect(extract('**夜の森 (!BG: background/屋外/森)**')).toEqual(expected)
    expect(extract('> 引用 (!BG: background/屋外/森)')).toEqual(expected)
    expect(extract('- 項目 (!BG: background/屋外/森)')).toEqual(expected)
  })

  it('同じ段落に複数ある場合は最後のものを使う', () => {
    expect(extract('(!BG: background/屋外/森) から (!BG: background/屋内/城)')?.imageName).toBe('城')
  })

  it('段落が分かれている場合は最初の段落のものを使う', () => {
    expect(extract('(!BG: background/屋外/森)\n\n(!BG: background/屋内/城)')?.imageName).toBe('森')
    expect(extract('- (!BG: background/屋外/森)\n- (!BG: background/屋内/城)')?.imageName).toBe('森')
  })

  it('強調の中のものは、同じ段落の地の文より優先する', () => {
    expect(extract('**(!BG: background/屋外/森)** と (!BG: background/屋内/城)')?.imageName).toBe('森')
  })

  it('入れ子が深すぎる場合は探さない', () => {
    expect(extract('> > (!BG: background/屋外/森)', 2)?.imageName).toBe('森')
    expect(extract('> > (!BG: background/屋外/森)', 1)).toBeNull()
  })

  it('同じ本文には同じ結果を返す', () => {
    const { extractDirectiveFromContent } = backgroundDirectiveExtractor({ enableCaching: true })
    const content = '(!BG: background/屋外/森)'
    expect(extractDirectiveFromContent(content)).toBe(extractDirectiveFromContent(content))
  })
})
