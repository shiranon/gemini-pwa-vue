import { beforeEach, describe, expect, it } from 'bun:test'
import { loadPresetFont, readFontFile, registerUploadedFont, toFontStack } from '~/lib/fonts'

class FakeFileReader {
  result = 'data:font/woff2;base64,eA=='
  onload: (() => void) | null = null
  readAsDataURL() {
    queueMicrotask(() => this.onload?.())
  }
}
Object.assign(globalThis, { FileReader: FakeFileReader })

type FakeElement = Record<string, unknown> & { remove: () => void }

let head: FakeElement[] = []

beforeEach(() => {
  head = []
  Object.assign(globalThis, {
    document: {
      head: { appendChild: (element: FakeElement) => head.push(element) },
      createElement: (): FakeElement => {
        const element: FakeElement = { remove: () => (head = head.filter((other) => other !== element)) }
        return element
      },
      getElementById: (id: string) => head.find((element) => element.id === id) ?? null,
      querySelector: (selector: string) => head.find((element) => selector === `link[href="${String(element.href)}"]`) ?? null,
    },
  })
})

describe('Webフォントの読み込み', () => {
  it('同じフォントは1回だけ読み込む', () => {
    loadPresetFont('noto-sans-jp')
    loadPresetFont('noto-sans-jp')
    expect(head.map(({ href }) => href)).toEqual(['https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;600&display=swap'])
  })

  it.each(['system', '存在しないプリセット'])('%s では何も読み込まない', (preset) => {
    loadPresetFont(preset)
    expect(head).toEqual([])
  })

  it('失敗したら、次に選んだときに読み込み直す', () => {
    loadPresetFont('m-plus-1p')
    const onerror = head[0]?.onerror
    if (typeof onerror === 'function') onerror()
    expect(head).toEqual([])
    loadPresetFont('m-plus-1p')
    expect(head).toHaveLength(1)
  })
})

describe('アップロードしたフォント', () => {
  it('拡張子を除いたファイル名を、フォントの名前にする', async () => {
    const font = await readFontFile(new File(['x'], '手書き.v2.WOFF2'))
    expect(font).toEqual({ name: '手書き.v2', dataUrl: 'data:font/woff2;base64,eA==' })
    expect(toFontStack(font.name)).toStartWith('"手書き.v2", system-ui')
  })

  it('フォント以外のファイルは受け付けない', async () => {
    await expect(readFontFile(new File(['x'], 'font.png'))).rejects.toThrow('対応形式')
  })

  it('同じ名前で登録し直すと、新しい内容に置き換わる', () => {
    registerUploadedFont({ name: 'A', dataUrl: 'data:old' })
    registerUploadedFont({ name: 'A', dataUrl: 'data:new' })
    expect(head.map(({ textContent }) => textContent)).toEqual([expect.stringContaining('data:new')])
  })
})
