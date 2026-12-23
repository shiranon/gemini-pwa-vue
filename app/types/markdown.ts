/**
 * Markdown を安全に表示するための構文木。生の HTML は持たず、すべて文字列として扱う。
 */
interface ParentNode<Type extends string, Child> {
  type: Type
  children: Child[]
}

export interface MarkdownTextNode {
  type: 'text'
  value: string
}

interface MarkdownLinkNode extends ParentNode<'link', MarkdownInlineNode> {
  href: string
  title: string | null
}

export interface MarkdownImageNode {
  type: 'image'
  src: string
  alt: string
  title: string | null
}

export interface MarkdownCharacterImageNode {
  type: 'characterImage'
  characterName: string
  outfitName: string
  expression: string
  alt?: string
}

export interface MarkdownBackgroundDirectiveNode {
  type: 'backgroundDirective'
  categoryName: string
  imageName: string
}

export type MarkdownInlineNode =
  | MarkdownTextNode
  | { type: 'break' }
  | { type: 'inlineCode'; value: string }
  | ParentNode<'strong' | 'emphasis' | 'delete', MarkdownInlineNode>
  | MarkdownLinkNode
  | MarkdownImageNode
  | MarkdownCharacterImageNode
  | MarkdownBackgroundDirectiveNode

interface MarkdownHeadingNode extends ParentNode<'heading', MarkdownInlineNode> {
  depth: number
}

interface MarkdownListNode {
  type: 'list'
  ordered: boolean
  loose: boolean
  items: Array<ParentNode<'listItem', MarkdownBlockNode>>
}

/** 段落に画像が1枚だけあるときの表示。title はキャプションになる */
type MarkdownFigureNode = Omit<MarkdownImageNode, 'type'> & { type: 'figure' }

export type MarkdownBlockNode =
  | ParentNode<'paragraph', MarkdownInlineNode>
  | MarkdownHeadingNode
  | { type: 'code'; language: string; value: string }
  | ParentNode<'blockquote', MarkdownBlockNode>
  | MarkdownListNode
  | MarkdownFigureNode
  | { type: 'thematicBreak' }
