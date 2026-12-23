import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { withSetup } from '../helpers/withSetup'

const settings: { backgroundImageDataUrl: string | null } = { backgroundImageDataUrl: null }
mock.module('~/stores/settings', () => ({ useSettingsStore: () => ({ settings }) }))

const { useTemporaryBackground } = await import('~/composables/useTemporaryBackground')

const FOREST = 'data:image/png;base64,Zm9yZXN0'
const CITY = 'data:image/png;base64,Y2l0eQ=='
const SAVED = 'data:image/jpeg;base64,c2F2ZWQ='

/** 作成済みで、まだ解放されていない Object URL */
const liveUrls = new Set<string>()
let nextUrl = 0
spyOn(URL, 'createObjectURL').mockImplementation(() => {
  const url = `blob:test/${++nextUrl}`
  liveUrls.add(url)
  return url
})
spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
  liveUrls.delete(url)
})

beforeEach(() => {
  liveUrls.clear()
  settings.backgroundImageDataUrl = SAVED
})

describe('useTemporaryBackground', () => {
  it('一時的な背景がない場合は設定の背景を使用する', () => {
    expect(withSetup(useTemporaryBackground).result.currentBackgroundUrl.value).toBe(SAVED)

    settings.backgroundImageDataUrl = null
    expect(withSetup(useTemporaryBackground).result.currentBackgroundUrl.value).toBeNull()
  })

  it('一時的な背景は設定の背景より優先され、Data URL は Object URL に変換される', async () => {
    const { result } = withSetup(useTemporaryBackground)
    await result.setTemporaryBackground(FOREST)

    expect(result.currentBackgroundUrl.value).toStartWith('blob:')
    expect([...liveUrls]).toEqual([result.currentBackgroundUrl.value ?? ''])
  })

  it('Data URL 以外はそのまま使う', async () => {
    const { result } = withSetup(useTemporaryBackground)
    await result.setTemporaryBackground('https://example.com/a.png')
    expect(result.currentBackgroundUrl.value).toBe('https://example.com/a.png')
    expect(liveUrls.size).toBe(0)
  })

  it('変換できない Data URL はそのまま使う', async () => {
    const { result } = withSetup(useTemporaryBackground)
    const fetchSpy = spyOn(globalThis, 'fetch').mockRejectedValue(new Error('変換失敗'))
    await result.setTemporaryBackground(FOREST)
    fetchSpy.mockRestore()
    expect(result.currentBackgroundUrl.value).toBe(FOREST)
  })

  it('背景を切り替えると前の Object URL を解放する', async () => {
    const { result } = withSetup(useTemporaryBackground)
    await result.setTemporaryBackground(FOREST)
    const first = result.currentBackgroundUrl.value ?? ''
    await result.setTemporaryBackground(CITY)

    expect(liveUrls.has(first)).toBe(false)
    expect([...liveUrls]).toEqual([result.currentBackgroundUrl.value ?? ''])
  })

  it('前に使った背景へ戻しても、解放済みの Object URL を使わない', async () => {
    const { result } = withSetup(useTemporaryBackground)
    await result.setTemporaryBackground(FOREST)
    await result.setTemporaryBackground(CITY)
    await result.setTemporaryBackground(FOREST)

    expect(liveUrls.has(result.currentBackgroundUrl.value ?? '')).toBe(true)
    expect(liveUrls.size).toBe(1)
  })

  it('アンマウント時にすべての Object URL を解放する', async () => {
    const { result, unmount } = withSetup(useTemporaryBackground)
    for (let i = 0; i < 8; i++) await result.setTemporaryBackground(`data:text/plain,${i}`)
    unmount()
    expect(liveUrls.size).toBe(0)
  })
})
