import { marked, type MarkedToken, type Token, type Tokens } from 'marked'
import type { MarkdownBlockNode, MarkdownInlineNode } from '~/types/markdown'
import { logger } from '~/lib/logger'
import { findCharacterImage, splitDirectives } from '~/lib/markdownDirectives'
import { toSafeUrl } from '~/lib/safeUrl'

export type { MarkdownBlockNode, MarkdownInlineNode } from '~/types/markdown'

/**
 * Markdownテキストを安全にレンダリング可能なノードへ変換する
 */
export const parseMarkdown = (content: string): MarkdownBlockNode[] => {
  if (!content) return []

  try {
    return toBlockNodes(marked.lexer(content, { gfm: true, breaks: true }))
  } catch (error) {
    logger.warn('Markdownの解析に失敗しました:', { component: 'markdown' }, error)
    return [toTextParagraph(content)]
  }
}

const TOKEN_TYPES: ReadonlySet<string> = new Set<MarkedToken['type']>([
  'blockquote',
  'br',
  'checkbox',
  'code',
  'codespan',
  'def',
  'del',
  'em',
  'escape',
  'heading',
  'hr',
  'html',
  'image',
  'link',
  'list',
  'list_item',
  'paragraph',
  'space',
  'strong',
  'table',
  'text',
])

/** marked の Token は拡張用の any を含むため、標準のトークンに絞って型を効かせる */
const isMarkedToken = (token: Token): token is MarkedToken => TOKEN_TYPES.has(token.type)

const toTextParagraph = (value: string): MarkdownBlockNode => ({ type: 'paragraph', children: [{ type: 'text', value }] })

const toBlockNodes = (tokens: Token[]): MarkdownBlockNode[] => tokens.filter(isMarkedToken).flatMap(toBlockNode)

const toBlockNode = (token: MarkedToken): MarkdownBlockNode[] => {
  switch (token.type) {
    case 'paragraph':
      return toParagraph(toInlineNodes(token.tokens))
    case 'text': {
      const children = toInlineNodes(token.tokens ?? [])
      return children.length > 0 ? [{ type: 'paragraph', children }] : []
    }
    case 'heading':
      return [{ type: 'heading', depth: token.depth, children: toInlineNodes(token.tokens) }]
    case 'code': {
      const { lang = '', text } = token
      return [{ type: 'code', language: lang || 'plaintext', value: text }]
    }
    case 'blockquote':
      return [{ type: 'blockquote', children: toBlockNodes(token.tokens) }]
    case 'list':
      return [
        {
          type: 'list',
          ordered: token.ordered,
          loose: token.loose,
          items: token.items.map((item) => ({ type: 'listItem', children: toBlockNodes(item.tokens) })),
        },
      ]
    case 'hr':
      return [{ type: 'thematicBreak' }]
    default: {
      // 生のHTMLや表など、対応していない構文は元の文字列のまま表示する
      const raw = token.raw.trim()
      return raw ? [toTextParagraph(raw)] : []
    }
  }
}

const toParagraph = (children: MarkdownInlineNode[]): MarkdownBlockNode[] => {
  const visible = children.filter((node) => node.type !== 'break' && !(node.type === 'text' && node.value.trim() === ''))
  const [first] = visible
  if (visible.length === 1 && first?.type === 'image') return [{ ...first, type: 'figure' }]
  return children.length > 0 ? [{ type: 'paragraph', children }] : []
}

const toInlineNodes = (tokens: Token[]): MarkdownInlineNode[] => mergeAdjacentTextNodes(tokens.filter(isMarkedToken).flatMap(toInlineNode))

const toInlineNode = (token: MarkedToken): MarkdownInlineNode[] => {
  switch (token.type) {
    case 'text':
      return splitDirectives(token.text)
    case 'escape':
      return [{ type: 'text', value: token.text }]
    case 'strong':
      return [{ type: 'strong', children: toInlineNodes(token.tokens) }]
    case 'em':
      return [{ type: 'emphasis', children: toInlineNodes(token.tokens) }]
    case 'del':
      return [{ type: 'delete', children: toInlineNodes(token.tokens) }]
    case 'codespan':
      return [{ type: 'inlineCode', value: token.text }]
    case 'br':
      return [{ type: 'break' }]
    case 'link':
      return toLink(token)
    case 'image':
      return toImage(token)
    default:
      return [{ type: 'text', value: token.raw }]
  }
}

const toLink = (token: Tokens.Link): MarkdownInlineNode[] => {
  const children = toInlineNodes(token.tokens)
  const href = toSafeUrl(token.href)
  return href ? [{ type: 'link', href, title: token.title ?? null, children }] : children
}

const toImage = ({ href, text, title }: Tokens.Image): MarkdownInlineNode[] => {
  const characterImage = href.startsWith(':character/') ? findCharacterImage(`![${text}](${href})`) : undefined
  if (characterImage) return [characterImage]

  const src = toSafeUrl(href)
  return src ? [{ type: 'image', src, alt: text, title }] : []
}

const mergeAdjacentTextNodes = (nodes: MarkdownInlineNode[]): MarkdownInlineNode[] => {
  const merged: MarkdownInlineNode[] = []
  for (const node of nodes) {
    const last = merged.at(-1)
    if (last?.type === 'text' && node.type === 'text') {
      last.value += node.value
    } else {
      merged.push(node)
    }
  }
  return merged
}
