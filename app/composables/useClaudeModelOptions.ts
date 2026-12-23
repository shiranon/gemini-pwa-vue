import type { Ref } from 'vue'
import { toModelOptions, useModelOptions } from '~/composables/useModelOptions'
import { listClaudeModels } from '~/lib/chat-providers/claudeModels'

/** Claudeモデルの選択肢。APIキーがない場合や取得できない場合は、固定の一覧になる */
export const useClaudeModelOptions = (apiKey: Ref<string>) => useModelOptions({ source: apiKey, load: async (key) => toModelOptions(await listClaudeModels(key)), loadsWhenEmpty: true })
