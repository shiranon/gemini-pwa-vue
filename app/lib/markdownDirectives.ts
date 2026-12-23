import type { MarkdownBackgroundDirectiveNode, MarkdownCharacterImageNode, MarkdownInlineNode } from '~/types/markdown'
import { logger } from '~/lib/logger'

/** 例: ![C-](:character/キャラクター名/衣装/表情) */
const CHARACTER_IMAGE = /!\[([^\]]*)\]\(:character\/([^/]+)\/([^/]+)\/([^)]+)\)/g
/** 例: (!BG: background/カテゴリ/画像名) または (!BG :background/カテゴリ/画像名) */
const BACKGROUND_DIRECTIVE = /\(!BG\s*:\s*background\/([^/]+)\/([^)]+)\)/g

const toCharacterImage = ([, alt = '', characterName = '', outfitName = '', expression = '']: string[]): MarkdownCharacterImageNode => ({
  type: 'characterImage',
  characterName: characterName.trim(),
  outfitName: outfitName.trim(),
  expression: expression.trim(),
  alt: alt || undefined,
})

/** 文字列に含まれる最初のキャラクター画像を返す */
export const findCharacterImage = (text: string): MarkdownCharacterImageNode | undefined => Array.from(text.matchAll(CHARACTER_IMAGE), toCharacterImage)[0]

const splitCharacterImages = (text: string): MarkdownInlineNode[] => {
  const nodes: MarkdownInlineNode[] = []
  let end = 0
  for (const match of text.matchAll(CHARACTER_IMAGE)) {
    nodes.push({ type: 'text', value: text.slice(end, match.index) }, toCharacterImage(match))
    end = match.index + match[0].length
  }
  nodes.push({ type: 'text', value: text.slice(end) })
  return nodes.filter((node) => node.type !== 'text' || node.value !== '')
}

const toBackgroundDirective = ([notation, category = '', image = '']: string[]): MarkdownBackgroundDirectiveNode[] => {
  const categoryName = category.trim()
  const imageName = image.trim()
  if (!categoryName || !imageName) {
    logger.warn(`Invalid background directive format: ${notation}`, { component: 'markdown' })
    return []
  }
  return [{ type: 'backgroundDirective', categoryName, imageName }]
}

/** 地の文を、背景の指定とキャラクター画像のノードに分ける */
export const splitDirectives = (text: string): MarkdownInlineNode[] => {
  const directives = Array.from(text.matchAll(BACKGROUND_DIRECTIVE)).flatMap(toBackgroundDirective)
  if (directives.length === 0) return splitCharacterImages(text)

  // split の結果は [地の文, カテゴリ, 画像名, 地の文, ...] の繰り返しになる
  const texts = text.split(BACKGROUND_DIRECTIVE).filter((part, index) => index % 3 === 0 && part)
  return Array.from({ length: Math.max(texts.length, directives.length) }, (_, index) => [...splitCharacterImages(texts[index] ?? ''), ...directives.slice(index, index + 1)]).flat()
}
