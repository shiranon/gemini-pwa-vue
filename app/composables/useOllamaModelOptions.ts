import { ref, type Ref } from 'vue'
import { fetchOllamaModelNames } from '~/lib/chat-providers/ollamaModels'
import { logger } from '~/lib/logger'
import { protocolRestrictedUrlSchema } from '~/lib/validation'
import { toModelOptions, useModelOptions, type ModelOption } from '~/composables/useModelOptions'

/** Ollamaモデルの選択肢と、接続できない場合の理由 */
export function useOllamaModelOptions(baseUrl: Ref<string>) {
  const connectionError = ref<string | null>(null)

  const fail = (message: string): ModelOption[] => {
    connectionError.value = message
    return []
  }

  const load = async (url: string): Promise<ModelOption[]> => {
    connectionError.value = null
    if (!url) return fail('ベースURLが設定されていません')
    if (!protocolRestrictedUrlSchema().safeParse(url).success) return fail('無効なURLです。http:// または https:// で始まるURLを入力してください。')
    try {
      const names = await fetchOllamaModelNames(url)
      return names.length > 0 ? toModelOptions(names) : fail('モデルが見つかりません。Ollamaでモデルをダウンロードしてください。')
    } catch (error) {
      logger.error('Ollamaモデルの読み込みに失敗:', { component: 'useOllamaModelOptions' }, error)
      return fail('Ollamaに接続できません。Ollamaが起動しているか確認してください。')
    }
  }

  return { ...useModelOptions({ source: baseUrl, load }), connectionError }
}
