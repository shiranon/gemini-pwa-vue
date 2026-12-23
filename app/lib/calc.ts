export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min
  return Math.max(min, Math.min(max, value))
}

/** 入力欄の値を範囲内の数値にする。空欄や数値でない場合は null */
export function clampInput(input: string | number | undefined, { min, max }: { min: number; max: number }): number | null {
  if (input === undefined || input === '' || Number.isNaN(Number(input))) return null
  return clamp(Number(input), min, max)
}

export function round(value: number, decimals = 0): number {
  const p = Math.pow(10, decimals)
  return Math.round((value + Number.EPSILON) * p) / p
}

export function toPercent(value: number, decimals = 0): number {
  return round(value * 100, decimals)
}

export function fromPercent(percent: number, decimals = 2): number {
  return round(percent / 100, decimals)
}
