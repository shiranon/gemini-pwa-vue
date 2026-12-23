<template>
  <div class="markdown-body [&>.markdown-list--loose]:gap-2! [&>ol]:list-decimal [&>ul]:list-disc">
    <MarkdownBlock
      v-for="(block, index) in nodes"
      :key="index"
      :node="block"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, createTextVNode, h, type VNode } from 'vue'
import MarkdownImage from '~/components/common/MarkdownImage.vue'
import CharacterImageRenderer from '~/components/common/CharacterImageRenderer.vue'
import { highlight } from '~/lib/highlight'
import { parseMarkdown } from '~/lib/markdown'
import type { MarkdownBlockNode, MarkdownInlineNode } from '~/types/markdown'

const { content = '' } = defineProps<{ content?: string }>()

const nodes = computed(() => parseMarkdown(content))

const renderInlineNode = (node: MarkdownInlineNode, key: number): VNode => {
  switch (node.type) {
    case 'text':
      return createTextVNode(node.value)
    case 'break':
      return h('br', { key })
    case 'inlineCode':
      return h('code', { key }, node.value)
    case 'strong':
      return h('strong', { key }, node.children.map(renderInlineNode))
    case 'emphasis':
      return h('em', { key }, node.children.map(renderInlineNode))
    case 'delete':
      return h('del', { key }, node.children.map(renderInlineNode))
    case 'link':
      return h('a', { key, href: node.href, title: node.title ?? undefined, target: '_blank', rel: 'noopener noreferrer' }, node.children.map(renderInlineNode))
    case 'image':
      return h('img', { key, class: 'markdown-inline-image', src: node.src, alt: node.alt, title: node.title ?? undefined, loading: 'lazy', decoding: 'async' })
    case 'characterImage': {
      const { characterName, outfitName, expression, alt } = node
      return h(CharacterImageRenderer, { key: [key, characterName, outfitName, expression].join('/'), characterName, outfitName, expression, alt })
    }
    default:
      return h('span', { key, class: 'text-muted-foreground text-sm' }, `[背景: ${node.categoryName}/${node.imageName}]`)
  }
}

const renderCode = ({ language, value }: Extract<MarkdownBlockNode, { type: 'code' }>, key?: number): VNode => {
  const className = `prism-code language-${language}`
  return h('pre', { key, class: className }, [h('code', { class: className, innerHTML: highlight(value, language) })])
}

const renderBlockNode = (node: MarkdownBlockNode, key?: number): VNode => {
  switch (node.type) {
    case 'paragraph':
      return h('p', { key }, node.children.map(renderInlineNode))
    case 'heading':
      return h(`h${node.depth}`, { key }, node.children.map(renderInlineNode))
    case 'code':
      return renderCode(node, key)
    case 'blockquote':
      return h('blockquote', { key }, node.children.map(renderBlockNode))
    case 'list':
      return h(
        node.ordered ? 'ol' : 'ul',
        { key, class: ['markdown-list', { 'markdown-list--loose': node.loose }] },
        node.items.map((item, index) => h('li', { key: index }, item.children.map(renderBlockNode)))
      )
    case 'figure':
      return h(MarkdownImage, { key, src: node.src, alt: node.alt, title: node.title })
    default:
      return h('hr', { key, class: 'markdown-hr' })
  }
}

const MarkdownBlock = ({ node }: { node: MarkdownBlockNode }) => renderBlockNode(node)
</script>
