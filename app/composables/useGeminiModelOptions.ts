import type { Ref } from 'vue'
import { listGeminiModels } from '~/lib/gemini'
import { logger } from '~/lib/logger'
import { toModelOptions, useModelOptions } from '~/composables/useModelOptions'

/** 一覧を取得できない場合の選択肢 */
const FALLBACK_OPTIONS = toModelOptions([
  'gemini-3.1-pro-preview',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
])

/** Geminiモデルの選択肢 */
export function useGeminiModelOptions(apiKey: Ref<string>) {
  const load = async (key: string) => {
    try {
      const names = await listGeminiModels(key)
      return names.length > 0 ? toModelOptions(names) : FALLBACK_OPTIONS
    } catch (error) {
      logger.error('モデルの読み込みに失敗:', { component: 'useGeminiModelOptions' }, error)
      return FALLBACK_OPTIONS
    }
  }

  return useModelOptions({ source: apiKey, load, initialOptions: FALLBACK_OPTIONS })
}
