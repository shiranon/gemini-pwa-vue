/**
 * 現在の日付と時刻を日本標準時で返す関数
 */

import { Type } from '@google/genai'
import type { FunctionDeclaration } from '~/types/function-calling'
import { defineTool, type ToolError } from '~/function-calling/tool'

export const getCurrentDateTime = defineTool<{ date: string; weekday: string; time: string; timezone: string } | ToolError>(
  'getCurrentDateTime',
  () => {
    const formatter = new Intl.DateTimeFormat('ja-JP', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
    const parts = formatter.formatToParts(new Date())
    const read = (type: Intl.DateTimeFormatPartTypes): string => parts.find((part) => part.type === type)?.value ?? ''

    return {
      date: `${read('year')}年${read('month')}月${read('day')}日`,
      weekday: read('weekday'),
      time: `${read('hour')}:${read('minute')}:${read('second')}`,
      timezone: 'JST (UTC+9)',
    }
  },
  (message) => ({ error: `時刻の取得中にエラーが発生しました: ${message}` })
)

export const getCurrentDateTimeDeclaration: FunctionDeclaration = {
  name: 'getCurrentDateTime',
  description: '現在の日付と時刻をJST（日本標準時）で取得します。年月日、曜日、時分秒、タイムゾーン情報を返します。',
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
}
