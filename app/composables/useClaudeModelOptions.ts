import { onMounted, ref, watch, type Ref } from 'vue'
import type { ModelOption } from '~/composables/useGeminiModelOptions'
import { listClaudeModels } from '~/lib/chat-providers/claudeModels'

/** Claudeモデルの候補を<Select>用の配列として提供する。APIキーが変わるたびに取得し直す */
export function useClaudeModelOptions(apiKey: Ref<string>): { modelOptions: Ref<ModelOption[]> } {
  const modelOptions = ref<ModelOption[]>([])

  const fetchModels = async () => {
    const models = await listClaudeModels(apiKey.value)
    modelOptions.value = models.map((model) => ({ value: model, label: model }))
  }

  watch(apiKey, fetchModels)
  onMounted(fetchModels)

  return { modelOptions }
}
