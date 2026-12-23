import { parseMarkdown, type MarkdownBlockNode, type MarkdownInlineNode } from '~/lib/markdown'

export interface BackgroundDirective {
  categoryName: string
  imageName: string
}

const MAX_DEPTH = 10

type MarkdownNode = MarkdownBlockNode | MarkdownInlineNode

/** 子ノードの一覧。リストは項目ごとに分ける */
const getChildLists = (node: MarkdownNode): MarkdownNode[][] => {
  if (node.type === 'list') return node.items.map((item) => item.children)
  return 'children' in node ? [node.children] : []
}

/** 子ノードにあるものを文書の先頭から優先し、なければ同じ階層の最後のものを返す */
const findDirective = (nodes: MarkdownNode[], remainingDepth: number): BackgroundDirective | null => {
  if (remainingDepth < 0) return null

  for (const node of nodes) {
    // 段落と見出しは入れ子の深さに数えない
    const childDepth = node.type === 'paragraph' || node.type === 'heading' ? remainingDepth : remainingDepth - 1
    for (const children of getChildLists(node)) {
      const directive = findDirective(children, childDepth)
      if (directive) return directive
    }
  }

  const directive = nodes.findLast((node) => node.type === 'backgroundDirective')
  return directive ? { categoryName: directive.categoryName, imageName: directive.imageName } : null
}

/** 本文のMarkdownから、背景の指定を取り出す */
export const findBackgroundDirective = (content: string, maxDepth = MAX_DEPTH): BackgroundDirective | null => findDirective(parseMarkdown(content), maxDepth)
