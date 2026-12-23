import { describe, expect, it } from 'bun:test'
import { computeNextEnabledFunctionTools } from '~/function-calling/selection'

describe('computeNextEnabledFunctionTools', () => {
  const ordered = ['a', 'b', 'c']

  it('有効にした関数を、一覧の並び順の位置に加える', () => {
    expect(computeNextEnabledFunctionTools(['c'], { name: 'a', enabled: true }, ordered)).toEqual(['a', 'c'])
    expect(computeNextEnabledFunctionTools(['a', 'a'], { name: 'a', enabled: true }, ordered)).toEqual(['a'])
  })

  it('無効にした関数と、一覧に無い古い選択を除く', () => {
    expect(computeNextEnabledFunctionTools(['b', 'a', '廃止'], { name: 'b', enabled: false }, ordered)).toEqual(['a'])
    expect(computeNextEnabledFunctionTools(['a'], { name: '廃止', enabled: false }, ordered)).toEqual(['a'])
  })

  it('一覧に無い関数を有効にしたら、末尾に加える', () => {
    expect(computeNextEnabledFunctionTools(['a'], { name: 'x', enabled: true }, ordered)).toEqual(['a', 'x'])
  })
})
