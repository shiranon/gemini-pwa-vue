import { describe, expect, it } from 'bun:test'
import { clampInput } from '~/lib/calc'

describe('入力欄の数値', () => {
  const range = { min: 0, max: 32 }

  it('範囲内に収める', () => {
    expect(clampInput('15', range)).toBe(15)
    expect(clampInput(50, range)).toBe(32)
    expect(clampInput(-3, range)).toBe(0)
  })

  it('0を入力できる', () => {
    expect(clampInput(0, range)).toBe(0)
  })

  it('空欄や数値でない入力は null になる', () => {
    for (const input of ['', undefined, 'abc', Number.NaN]) expect(clampInput(input, range)).toBeNull()
  })
})
