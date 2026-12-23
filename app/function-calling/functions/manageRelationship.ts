/**
 * キャラクター間の関係値（好感度、信頼度など）を多軸で管理する関数
 */

import { Type } from '@google/genai'
import type { FunctionCallArgs, FunctionDeclaration, FunctionExecutionContext } from '~/types/function-calling'
import { findSection, isMemory, openGameDay, openMemory, openSection, type Memory } from '~/function-calling/memory'
import { defineTool, findNumberChange, toText, unknownAction, withDefault } from '~/function-calling/tool'

interface RelationshipResult {
  success?: boolean
  value?: unknown
  newValue?: number
  relations?: Record<string, unknown>
  message?: string
  error?: string
}

const DEFAULT_AXIS = '好感度'

const isText = (value: unknown): value is string => typeof value === 'string' && value !== ''

/** 引数に誤りがあれば、AIに返す説明を返す */
const findArgumentError = ({ action, sourceCharacter, targetCharacter, value }: FunctionCallArgs): string | undefined => {
  if (!isText(action)) return "引数 'action' は必須です。"
  if (!isText(sourceCharacter)) return "引数 'sourceCharacter' は必須です。"

  const isChange = findNumberChange(action) !== undefined
  const needsTarget = isChange || action === 'get' || action === 'getAllAxes'
  if (needsTarget && !isText(targetCharacter)) return `アクション '${action}' には 'targetCharacter' が必須です。`
  if (isChange && typeof value !== 'number') return `アクション '${action}' には数値型の 'value' が必要です。`
  return undefined
}

/** 更新のない日が daysToDecay を超えた分だけ、1日ごとに decayValue を足した値を返す */
const createDecay =
  ({ daysToDecay, decayValue }: FunctionCallArgs, today: number) =>
  ({ value, lastUpdatedDay }: Memory): unknown => {
    if (typeof daysToDecay !== 'number' || typeof decayValue !== 'number') return value
    const decayDays = today - Number(lastUpdatedDay) - daysToDecay
    return decayDays > 0 ? Number(value) + decayDays * decayValue : value
  }

const clamp = (value: number, { clampMin, clampMax }: FunctionCallArgs): number => {
  const capped = typeof clampMax === 'number' ? Math.min(value, clampMax) : value
  return typeof clampMin === 'number' ? Math.max(capped, clampMin) : capped
}

const mapSections = <T>(parent: Memory, convert: (section: Memory) => T): Record<string, T> =>
  Object.fromEntries(Object.entries(parent).flatMap(([key, section]) => (isMemory(section) ? [[key, convert(section)]] : [])))

const runRelationship = (args: FunctionCallArgs, context: FunctionExecutionContext): RelationshipResult => {
  const error = findArgumentError(args)
  if (error) return { error }

  const { action, value } = args
  const source = toText(args.sourceCharacter)
  const target = toText(args.targetCharacter)
  const axis = toText(withDefault(args.axis, DEFAULT_AXIS))

  const memory = openMemory(context)
  const relationships = openSection(memory, 'relationships')
  const today = openGameDay(memory)
  const decay = createDecay(args, today)
  const openRelation = () => openSection(openSection(openSection(relationships, source), target), axis, { value: 0, lastUpdatedDay: today })

  const change = findNumberChange(action)
  if (change) {
    const relation = openRelation()
    const newValue = clamp(change(Number(decay(relation)), Number(value)), args)
    Object.assign(relation, { value: newValue, lastUpdatedDay: today })
    return { success: true, newValue, message: `${source}から${target}への${axis}が更新され、${newValue}になりました。` }
  }

  switch (action) {
    case 'get': {
      const current = decay(openRelation())
      return { success: true, value: current, message: `${source}から${target}への${axis}は現在 ${toText(current)} です。` }
    }

    case 'getAllAxes': {
      const axes = findSection(findSection(relationships, source), target)
      if (!axes) return { success: true, relations: {}, message: `${source}から${target}への関係はまだ設定されていません。` }
      return { success: true, relations: mapSections(axes, decay), message: `${source}から${target}への全関係軸を取得しました。` }
    }

    case 'getAllFromSource': {
      const targets = findSection(relationships, source)
      if (!targets) return { success: true, relations: {}, message: `${source}の人間関係はまだ設定されていません。` }
      return { success: true, relations: mapSections(targets, (axes) => mapSections(axes, decay)), message: `${source}が持つ全ての人間関係を取得しました。` }
    }

    default:
      return { error: unknownAction(action) }
  }
}

export const manageRelationship = defineTool('manageRelationship', runRelationship, (message) => ({ error: `内部エラーが発生しました: ${message}` }))

export const manageRelationshipDeclaration: FunctionDeclaration = {
  name: 'manageRelationship',
  description: 'キャラクター間の関係値（好感度、信頼度など）を多軸で管理します。関係値の設定、増減、取得、減衰機能を提供します。',
  parameters: {
    type: Type.OBJECT,
    properties: {
      sourceCharacter: {
        type: Type.STRING,
        description: '関係の主体となるキャラクター名',
      },
      targetCharacter: {
        type: Type.STRING,
        description: '関係の対象となるキャラクター名（get, set, increase, decrease, getAllAxesアクションで必須、getAllFromSourceでは不要）',
      },
      axis: {
        type: Type.STRING,
        description: '操作する関係の軸（例: "好感度", "信頼度", "緊張度"）。get, set, increase, decreaseアクションで必須、getAllAxes, getAllFromSourceでは不要。未指定時は"好感度"がデフォルト',
      },
      action: {
        type: Type.STRING,
        description: '実行するアクション（"set", "increase", "decrease", "get", "getAllAxes", "getAllFromSource"）',
        enum: ['set', 'increase', 'decrease', 'get', 'getAllAxes', 'getAllFromSource'],
      },
      value: {
        type: Type.NUMBER,
        description: 'set, increase, decrease アクションで使用する数値（これらのアクションでは必須、get, getAllAxes, getAllFromSourceでは不要）',
      },
      clampMin: {
        type: Type.NUMBER,
        description: '関係値の下限値',
      },
      clampMax: {
        type: Type.NUMBER,
        description: '関係値の上限値',
      },
      daysToDecay: {
        type: Type.NUMBER,
        description: '何日間更新がないと減衰が始まるか',
      },
      decayValue: {
        type: Type.NUMBER,
        description: '1日あたりに減衰する値（通常は負の数）',
      },
    },
    required: ['sourceCharacter', 'action'],
  },
}
