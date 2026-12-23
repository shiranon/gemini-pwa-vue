import { afterAll, describe, expect, it } from 'bun:test'
import { ref } from 'vue'
import { mockFetch } from '../helpers/chatHarness'

const originalFetch = globalThis.fetch
const { useOllamaModelOptions } = await import('~/composables/useOllamaModelOptions')

const fetchFrom = async (url: string) => {
  const options = useOllamaModelOptions(ref(url))
  await options.fetchModels()
  return options
}

describe('useOllamaModelOptions', () => {
  afterAll(() => {
    globalThis.fetch = originalFetch
  })

  it('Ollamaにあるモデルを選択肢にする', async () => {
    const urls: string[] = []
    mockFetch((_requestNumber, _signal, { url }) => {
      urls.push(url)
      return Response.json({ models: [{ name: 'llama3:latest', size: 1 }, { name: 'codellama:7b' }] })
    })

    const { modelOptions, connectionError, loadingModels } = await fetchFrom('http://localhost:11434')

    expect(urls).toEqual(['http://localhost:11434/api/tags'])
    expect(modelOptions.value).toEqual([
      { value: 'llama3:latest', label: 'llama3:latest' },
      { value: 'codellama:7b', label: 'codellama:7b' },
    ])
    expect(connectionError.value).toBeNull()
    expect(loadingModels.value).toBe(false)
  })

  it.each([{ models: [] }, { models: null }, {}])('モデルがなければ、ダウンロードするよう知らせる: %p', async (body) => {
    mockFetch(() => Response.json(body))

    const { modelOptions, connectionError } = await fetchFrom('http://localhost:11434')

    expect(modelOptions.value).toEqual([])
    expect(connectionError.value).toContain('モデルが見つかりません')
  })

  it.each([
    ['接続できない', () => Promise.reject(new TypeError('connection refused'))],
    ['HTTPエラー', () => new Response('Internal Server Error', { status: 500 })],
    ['JSONではない応答', () => new Response('<html></html>')],
  ])('モデルを取得できなければ、接続できないことを知らせる: %s', async (_name, respond) => {
    mockFetch(respond)

    const { modelOptions, connectionError, loadingModels } = await fetchFrom('http://localhost:11434')

    expect(modelOptions.value).toEqual([])
    expect(connectionError.value).toContain('Ollamaに接続できません')
    expect(loadingModels.value).toBe(false)
  })

  it.each([
    ['', 'ベースURLが設定されていません'],
    ['ftp://localhost', '無効なURLです'],
    ['localhost', '無効なURLです'],
  ])('URLが正しくなければ、通信せずに知らせる: %p', async (url, message) => {
    let requestCount = 0
    mockFetch(() => {
      requestCount++
      return Response.json({ models: [] })
    })

    const { connectionError } = await fetchFrom(url)

    expect(connectionError.value).toContain(message)
    expect(requestCount).toBe(0)
  })
})
