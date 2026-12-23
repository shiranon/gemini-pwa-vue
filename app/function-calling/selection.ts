/** ツールの選択を1つ切り替え、一覧の並び順にそろえて返す */
export const computeNextEnabledFunctionTools = (currentSelection: readonly string[], toggled: { name: string; enabled: boolean }, orderedNames: readonly string[]): string[] => {
  const selection = new Set(currentSelection)
  if (toggled.enabled) selection.add(toggled.name)
  else selection.delete(toggled.name)

  const nextSelection = orderedNames.filter((name) => selection.has(name))
  return toggled.enabled && !orderedNames.includes(toggled.name) ? [...nextSelection, toggled.name] : nextSelection
}
