import { afterEach, beforeEach, describe, expect, it, setSystemTime } from 'bun:test'
import { hexToRgba, normalizeHex } from '~/lib/color'
import { formatDate, formatFileSize, formatMessageTimestamp, truncateMessage, truncateText } from '~/lib/format'

describe('formatFileSize', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1 KB'],
    [1536, '1.5 KB'],
    [5 * 1024 ** 2, '5 MB'],
    [3.25 * 1024 ** 3, '3.3 GB'],
  ])('%d バイトを %s と表示する', (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected)
  })
})

describe('日時の表示', () => {
  const now = new Date(2026, 4, 20, 12, 0).getTime()
  const hour = 60 * 60 * 1000

  beforeEach(() => {
    setSystemTime(now)
  })
  afterEach(() => {
    setSystemTime()
  })

  it('1日以内は時刻、7日以内は曜日と時刻、それより前は日付と時刻を表示する', () => {
    expect(formatDate(now - 3 * hour)).toBe('09:00')
    expect(formatDate(now - 24 * hour)).toBe('12:00 (火)')
    expect(formatDate(now - 7 * 24 * hour)).toBe('5月13日 12:00')
  })

  it('メッセージには時刻だけを表示し、時刻がなければ空にする', () => {
    expect(formatMessageTimestamp(now)).toBe('12:00')
    expect(formatMessageTimestamp()).toBe('')
  })
})

describe('文字列の切り詰め', () => {
  it('上限以下ならそのまま返す', () => {
    expect(truncateMessage('abc', 3)).toBe('abc')
    expect(truncateText('abc', 3)).toBe('abc')
  })

  it('truncateMessage は文字数で切る', () => {
    expect(truncateMessage('0123456 89abc', 10)).toBe('0123456 89...')
    expect(truncateMessage('x'.repeat(101))).toBe(`${'x'.repeat(100)}...`)
  })

  it('truncateText は、上限の8割より後ろに空白があればそこで切る', () => {
    expect(truncateText('012345678 abc', 10)).toBe('012345678...')
    expect(truncateText('01234567 9abc', 10)).toBe('01234567 9...')
  })
})

describe('色の変換', () => {
  it('hexToRgba は3桁と6桁の16進数を変換し、不正な値は白にする', () => {
    expect(hexToRgba('#1af', 0.5)).toBe('rgba(17, 170, 255, 0.5)')
    expect(hexToRgba(' 102030 ')).toBe('rgba(16, 32, 48, 1)')
    expect(hexToRgba('red', 0.2)).toBe('rgba(255, 255, 255, 0.2)')
  })

  it('normalizeHex は #rrggbb に揃え、不正な値は既定の色にする', () => {
    expect(normalizeHex(' ABC ')).toBe('#aabbcc')
    expect(normalizeHex('#A1B2C3')).toBe('#a1b2c3')
    expect(normalizeHex('#12345')).toBe('#000000')
    expect(normalizeHex('', '#ffffff')).toBe('#ffffff')
  })
})
