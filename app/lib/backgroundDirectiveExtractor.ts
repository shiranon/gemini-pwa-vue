import { logger } from '~/lib/logger'
import { parseMarkdown, type MarkdownBlockNode, type MarkdownInlineNode } from '~/lib/markdown'

export interface BackgroundDirective {
  categoryName: string
  imageName: string
}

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

/** 本文のMarkdownから背景ディレクティブを取り出す関数を作る */
export function backgroundDirectiveExtractor({ maxDepth = 10, enableCaching = true }: BackgroundDirectiveExtractorOptions = {}) {
  const cache = new Map<string, BackgroundDirective | null>()

  const extractDirectiveFromContent = (content: string): BackgroundDirective | null => {
    if (!content.trim()) return null

    const cached = cache.get(content)
    if (cached !== undefined) return cached

    try {
      const directive = findDirective(parseMarkdown(content), maxDepth)
      if (enableCaching) cache.set(content, directive)
      return directive
    } catch (error) {
      logger.error('[backgroundDirectiveExtractor] ディレクティブ抽出エラー', { component: 'backgroundDirectiveExtractor' }, error)
      return null
    }
  }

  return { extractDirectiveFromContent }
}
