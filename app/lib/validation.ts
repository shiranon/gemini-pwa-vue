/** 入力値の検証 */
import { z } from 'zod'

/** 使えるプロトコルを限定したURL */
export const protocolRestrictedUrlSchema = (allowedProtocols: string[] = ['http:', 'https:']) =>
  z
    .url('有効なURLを入力してください')
    .refine((url) => URL.canParse(url) && allowedProtocols.includes(new URL(url).protocol), { message: `許可されていないプロトコルです。使用可能: ${allowedProtocols.join(', ')}` })

/** 設定フォーム用のバリデーションスキーマ */
export const settingsFormSchema = z.object({
  // API設定
  apiKey: z.string().min(1, 'APIキーは必須です').optional(),
  modelName: z.string().min(1, 'モデル名を選択してください').optional(),
  systemPrompt: z.string().optional(),

  // パフォーマンス設定
  temperature: z.number().min(0).max(2).optional().or(z.literal(null)),
  maxTokens: z.number().min(1).max(32768).optional().or(z.literal(null)),
  topK: z.number().min(1).max(40).optional().or(z.literal(null)),
  topP: z.number().min(0).max(1).optional().or(z.literal(null)),

  // 高度な設定
  streamingSpeed: z.number().min(10).max(200).optional(),
  maxRetries: z.number().min(0).max(10).optional(),
  enabledFunctionTools: z.array(z.string()).optional(),

  // UI設定
  fontFamily: z.string().optional(),
  messageFontSize: z.number().min(10).max(36).optional(),
  functionCallFontSize: z.number().min(8).max(28).optional(),
  thoughtFontSize: z.number().min(8).max(28).optional(),
  messageBubbleRadius: z.number().min(0).max(40).optional(),
  messageBubblePaddingX: z.number().min(4).max(48).optional(),
  messageBubblePaddingY: z.number().min(4).max(48).optional(),
  messageImageWidthPercent: z.number().min(10).max(100).optional().or(z.literal(null)),
  messageImageJustify: z.enum(['start', 'center', 'end']).optional(),
  userBubbleColor: z.string().optional(),
  assistantBubbleColor: z.string().optional(),
  themePreset: z.enum(['default', 'midnight', 'forest', 'rose', 'noir']).optional(),
  enterToSend: z.boolean().optional(),
  enableSwipeNavigation: z.boolean().optional(),
  hideSystemPromptInChat: z.boolean().optional(),
})
