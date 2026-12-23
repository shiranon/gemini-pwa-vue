import { afterEach, describe, expect, it, mock } from 'bun:test'
import { effectScope, ref, type EffectScope } from 'vue'
import { useGeminiModelOptions } from '~/composables/useGeminiModelOptions'

const originalFetch = globalThis.fetch
const scope: EffectScope = effectScope()

/** APIキーを入力したときの選択肢を返す */
const loadOptions = async (response: () => Response) => {
  globalThis.fetch = Object.assign(
    mock(() => Promise.resolve(response())),
    { preconnect: originalFetch.preconnect }
  ) as unknown as typeof fetch
  const apiKey = ref('')
  const modelOptions = scope.run(() => useGeminiModelOptions(apiKey).modelOptions)!
  const defaults = modelOptions.value
  apiKey.value = 'gemini-key'
  await Bun.sleep(20)
  return { defaults, options: modelOptions.value }
}

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('useGeminiModelOptions', () => {
  it('APIキーが入力されたら、利用できるGeminiモデルを重複なく選択肢にする', async () => {
    const { options } = await loadOptions(() => Response.json({ models: ['models/gemini-a', 'models/embedding', 'models/gemini-b', 'models/gemini-a'].map((name) => ({ name })) }))

    expect(options).toEqual([
      { value: 'gemini-a', label: 'gemini-a' },
      { value: 'gemini-b', label: 'gemini-b' },
    ])
  })

  it.each([
    { name: '取得に失敗した', response: () => Response.json({ error: { message: 'invalid key' } }, { status: 400 }) },
    { name: '一覧が空だった', response: () => Response.json({ models: [] }) },
  ])('$name ときは、既定の選択肢を使う', async ({ response }) => {
    const { defaults, options } = await loadOptions(response)

    expect(options).toEqual(defaults)
    expect(options.length).toBeGreaterThan(0)
  })
})
