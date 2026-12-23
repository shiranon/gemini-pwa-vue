import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'

const compress = mock(async (file: File, _options: object) => file)
mock.module('browser-image-compression', () => ({ default: compress }))
const settings = { enableImageOptimization: false, maxImageWidth: 100, maxImageHeight: 50, compressionQuality: 0.8, enableWebPConversion: true, webpQuality: 0.7 }
mock.module('~/stores/settings', () => ({ useSettingsStore: () => ({ settings }) }))

/** 画像とcanvasの動作。テストから差し替える */
const browser = { width: 10, height: 10, loads: true, reads: true, webpSize: 1 }
const liveUrls = new Set<string>()
let nextUrl = 0
spyOn(URL, 'createObjectURL').mockImplementation(() => {
  const url = `blob:${++nextUrl}`
  liveUrls.add(url)
  return url
})
spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
  liveUrls.delete(url)
})

class FakeImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  width = 0
  height = 0
  set src(_url: string) {
    queueMicrotask(() => {
      this.width = browser.width
      this.height = browser.height
      if (browser.loads) this.onload?.()
      else this.onerror?.()
    })
  }
}
class FakeFileReader {
  result: string | null = null
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  readAsDataURL(file: File) {
    queueMicrotask(() => {
      this.result = `data:${file.type};base64,QUJD`
      if (browser.reads) this.onload?.()
      else this.onerror?.()
    })
  }
}
const toBlob = mock((callback: (blob: Blob) => void, type: string, _quality: number) => callback(new Blob(['w'.repeat(browser.webpSize)], { type })))
const canvas = { getContext: () => ({ drawImage: () => {} }), toBlob }
/** 選択ダイアログで開かれた input */
class FakeInput {
  accept = ''
  value = ''
  files: File[] = []
  onchange?: () => void
  oncancel?: () => void
  click() {}
}
let input = new FakeInput()
Object.assign(globalThis, { Image: FakeImage, FileReader: FakeFileReader, HTMLInputElement: FakeInput })
Object.assign(document, {
  createElement: (tag: string) => {
    if (tag === 'canvas') return canvas
    input = new FakeInput()
    return input
  },
})

const { useAvatarImageUpload, useBackgroundImageUpload, useProfileImageUpload } = await import('~/composables/useImageUpload')

const png = (size = 100, name = 'a.png', type = 'image/png') => new File(['x'.repeat(size)], name, { type })
const optimizedUpload = () => {
  settings.enableImageOptimization = true
  return useAvatarImageUpload()
}

beforeEach(() => {
  Object.assign(browser, { width: 10, height: 10, loads: true, reads: true, webpSize: 1 })
  Object.assign(settings, { enableImageOptimization: false, enableWebPConversion: true })
  liveUrls.clear()
  compress.mockClear()
  toBlob.mockClear()
})

describe('最適化なしのアップロード', () => {
  it.each([useAvatarImageUpload, useBackgroundImageUpload, useProfileImageUpload])('画像を Data URL に変換する (%p)', async (useUpload) => {
    const upload = useUpload()
    expect(await upload.uploadImage(png())).toMatchObject({ base64Data: 'data:image/png;base64,QUJD', mimeType: 'image/png', size: 100 })
    expect(upload.error.value).toBeNull()
    expect(upload.maxSize).toBe(5 * 1024 * 1024)
  })

  it('大きすぎるファイルを断る', async () => {
    const upload = useAvatarImageUpload()
    expect(await upload.uploadImage(png(5 * 1024 * 1024 + 1))).toBeNull()
    expect(upload.error.value).toBe('ファイルサイズが5MBを超えています')
  })

  it('MIMEタイプか拡張子のどちらかが画像なら受け付ける', async () => {
    const upload = useAvatarImageUpload()
    expect(await upload.uploadImage(png(1, 'a.PNG', 'application/x-unknown'))).not.toBeNull()
    expect(await upload.uploadImage(png(1, 'noext', 'image/png'))).not.toBeNull()
    expect(await upload.uploadImage(png(1, 'a.pdf', 'application/pdf'))).toBeNull()
    expect(upload.error.value).toBe('サポートされていないファイル形式です (MIME: application/pdf, 拡張子: pdf)')
  })

  it('入力欄のファイルを変換し、失敗したら入力欄を空にする', async () => {
    const upload = useAvatarImageUpload()
    const target = Object.assign(new FakeInput(), { files: [png()], value: 'a.png' })
    expect(await upload.handleFileInput({ target } as unknown as Event)).toBe('data:image/png;base64,QUJD')
    expect(target.value).toBe('a.png')

    target.files = [png(1, 'a.pdf', 'application/pdf')]
    expect(await upload.handleFileInput({ target } as unknown as Event)).toBeNull()
    expect(target.value).toBe('')

    expect(await upload.handleFileInput({ target: new FakeInput() } as unknown as Event)).toBeNull()
  })

  it('選択ダイアログで選んだファイルを変換し、キャンセルなら null を返す', async () => {
    const upload = useProfileImageUpload()
    const selected = upload.selectFile()
    expect(input.accept).toBe('image/jpeg,image/png,image/gif,image/webp,image/avif')
    input.files = [png()]
    input.onchange?.()
    expect(await selected).toBe('data:image/png;base64,QUJD')

    const cancelled = upload.selectFile()
    input.oncancel?.()
    expect(await cancelled).toBeNull()
  })

  it('読み込めないファイルでは例外を投げずに error を設定する', async () => {
    browser.reads = false
    const upload = useAvatarImageUpload()
    expect(await upload.uploadImage(png())).toBeNull()
    expect(upload.error.value).toBe('ファイルの読み込み中にエラーが発生しました')
  })
})

describe('最適化ありのアップロード', () => {
  it('アップロードする時点の設定を使う', async () => {
    const upload = useAvatarImageUpload()
    settings.enableImageOptimization = true
    expect((await upload.uploadImage(png()))?.mimeType).toBe('image/webp')
  })

  it('小さくなる場合だけ WebP に変換する', async () => {
    const converted = await optimizedUpload().uploadImage(png())
    expect([converted?.mimeType, converted?.size]).toEqual(['image/webp', 1])
    expect(toBlob.mock.calls[0]?.slice(1)).toEqual(['image/webp', 0.7])

    browser.webpSize = 200
    expect((await optimizedUpload().uploadImage(png(100)))?.mimeType).toBe('image/png')
  })

  it('WebP の画像や、変換が無効な場合は変換しない', async () => {
    await optimizedUpload().uploadImage(png(100, 'a.webp', 'image/webp'))
    settings.enableWebPConversion = false
    await optimizedUpload().uploadImage(png())
    expect(toBlob).not.toHaveBeenCalled()
  })

  it.each([
    [100, 50, 0],
    [101, 50, 1],
    [100, 51, 1],
  ])('%ix%i の画像は %i 回縮小する', async (width, height, times) => {
    Object.assign(browser, { width, height })
    await optimizedUpload().uploadImage(png())
    expect(compress).toHaveBeenCalledTimes(times)
    if (times > 0) expect(compress.mock.calls[0]?.[1]).toEqual({ maxWidthOrHeight: 100, initialQuality: 1, useWebWorker: true })
  })

  it('WebP に変換しない場合は、設定した圧縮品質を使い、小さくなったときだけ置き換える', async () => {
    settings.enableWebPConversion = false
    const jpeg = () => png(100, 'a.jpg', 'image/jpeg')

    compress.mockResolvedValueOnce(png(10, 'a.jpg', 'image/jpeg'))
    expect((await optimizedUpload().uploadImage(jpeg()))?.size).toBe(10)
    expect(compress.mock.calls[0]?.[1]).toEqual({ initialQuality: 0.8, useWebWorker: true })

    compress.mockResolvedValueOnce(png(200, 'a.jpg', 'image/jpeg'))
    expect((await optimizedUpload().uploadImage(jpeg()))?.size).toBe(100)
  })

  it('10MBを超える場合は追加で圧縮する', async () => {
    settings.enableWebPConversion = false
    compress.mockResolvedValueOnce(png(10))
    const result = await optimizedUpload().uploadImage(png(10 * 1024 * 1024 + 1))
    expect(result?.size).toBe(10)
    expect(compress.mock.calls[0]?.[1]).toEqual({ maxSizeMB: 10, useWebWorker: true })
  })

  it('画像ではないファイル・壊れた画像では最適化の失敗を伝える', async () => {
    const upload = optimizedUpload()
    expect(await upload.uploadImage(png(1, 'a.pdf', 'application/pdf'))).toBeNull()
    expect(upload.error.value).toBe('画像の最適化に失敗しました')

    browser.loads = false
    const broken = optimizedUpload()
    expect(await broken.uploadImage(png())).toBeNull()
    expect(broken.error.value).toBe('画像の最適化に失敗しました')
  })

  it('寸法の確認と変換に使った Object URL を解放する', async () => {
    await optimizedUpload().uploadImage(png())
    browser.loads = false
    await optimizedUpload().uploadImage(png())
    expect(liveUrls.size).toBe(0)
  })
})
