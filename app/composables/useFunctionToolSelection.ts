import { computed, type WritableComputedRef } from 'vue'
import { useFunctionCalling } from '~/composables/useFunctionCalling'
import { computeNextEnabledFunctionTools } from '~/function-calling/selection'

/** AIに使わせる関数を一覧から選ぶ */
export const useFunctionToolSelection = (selectedNames: WritableComputedRef<string[]>) => {
  const { getFunctionRegistryEntries } = useFunctionCalling()

  const toolOptions = computed(() =>
    getFunctionRegistryEntries().map(({ name, entry: { meta = {}, declaration } }) => ({
      name,
      displayName: meta.displayName ?? name,
      description: meta.description ?? declaration.description ?? '',
      tags: meta.tags ?? [],
      argsHint: meta.argsHint,
      contextHint: meta.contextHint,
      isDisabledByDefault: meta.defaultEnabled === false,
    }))
  )
  const allNames = computed(() => toolOptions.value.map(({ name }) => name))

  const isSelected = (toolName: string) => selectedNames.value.includes(toolName)
  const setSelected = (toolName: string, isEnabled: boolean) => {
    selectedNames.value = computeNextEnabledFunctionTools(selectedNames.value, { name: toolName, enabled: isEnabled }, allNames.value)
  }
  const selectAll = () => {
    selectedNames.value = allNames.value
  }
  const clearAll = () => {
    selectedNames.value = []
  }

  return { toolOptions, isSelected, setSelected, selectAll, clearAll }
}
