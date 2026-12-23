import { parseMarkdown, type MarkdownBlockNode, type MarkdownInlineNode } from '~/lib/markdown'

export interface BackgroundDirective {
  categoryName: string
  imageName: string
}

const MAX_DEPTH = 10

type MarkdownNode = MarkdownBlockNode | MarkdownInlineNode

const getChildren = (node: MarkdownNode): MarkdownNode[] => {
  if (node.type === 'list') return node.items.flatMap((item) => item.children)
  return 'children' in node ? node.children : []
}

/** 背景の指定を、文書に書かれた順に並べる */
const listDirectives = (nodes: MarkdownNode[], remainingDepth: number): BackgroundDirective[] => {
  if (remainingDepth < 0) return []
  return nodes.flatMap((node) => {
    if (node.type === 'backgroundDirective') return [{ categoryName: node.categoryName, imageName: node.imageName }]
    // 段落と見出しは入れ子の深さに数えない
    return listDirectives(getChildren(node), node.type === 'paragraph' || node.type === 'heading' ? remainingDepth : remainingDepth - 1)
  })
}

/** 本文のMarkdownから、背景の指定を取り出す。場面が移り変わる返事では、最後の場面に合わせる */
export const findBackgroundDirective = (content: string, maxDepth = MAX_DEPTH): BackgroundDirective | null => listDirectives(parseMarkdown(content), maxDepth).at(-1) ?? null
