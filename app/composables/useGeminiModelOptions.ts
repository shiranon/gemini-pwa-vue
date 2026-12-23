import { onMounted, ref, watch, type Ref } from 'vue'
import { listGeminiModels } from '~/lib/gemini'
import { logger } from '~/lib/logger'

export interface ModelOption {
  value: string
  label: string
}

const toOption = (name: string): ModelOption => ({ value: name, label: name })

/** 一覧を取得できないときの選択肢 */
const DEFAULT_OPTIONS = [
  'gemini-3.1-pro-preview',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
].map(toOption)

/** Geminiモデルの選択肢。APIキーが変わるたびに取得し直す */
export function useGeminiModelOptions(apiKey: Readonly<Ref<string>>): { modelOptions: Ref<ModelOption[]> } {
  const modelOptions = ref(DEFAULT_OPTIONS)

  const loadModels = async () => {
    if (!apiKey.value) return
    try {
      const names = await listGeminiModels(apiKey.value)
      modelOptions.value = names.length > 0 ? names.map(toOption) : DEFAULT_OPTIONS
    } catch (error) {
      logger.error('モデルの読み込みに失敗:', { component: 'useGeminiModelOptions' }, error)
      modelOptions.value = DEFAULT_OPTIONS
    }
  }

  watch(apiKey, loadModels)
  onMounted(loadModels)

  return { modelOptions }
}
