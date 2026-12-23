import { describe, expect, it } from 'bun:test'
import { DEFAULT_ENABLED_FUNCTION_TOOLS } from '~/constants/constants'
import { functionToolDefinitions } from '~/function-calling/registry'

describe('最初から有効な関数', () => {
  it('定数の一覧と、レジストリの設定が一致する', () => {
    const enabled = functionToolDefinitions.filter((definition) => definition.meta?.defaultEnabled ?? true).map((definition) => definition.declaration.name)
    expect([...DEFAULT_ENABLED_FUNCTION_TOOLS] as unknown).toEqual(enabled)
  })
})
