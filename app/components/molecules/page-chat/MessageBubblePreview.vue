<template>
  <div class="max-w-full space-y-3 overflow-hidden">
    <div
      class="border-border relative ml-2 max-w-full transform-[translateZ(0)] border wrap-break-word hyphens-auto shadow-sm transition-all duration-200 sm:ml-4 md:ml-8"
      :style="getBubbleStyle(appearance, appearance.userBubbleColor, 0.45)"
    >
      <div
        class="mb-2 leading-[1.6]"
        :style="{ fontSize: `${appearance.messageFontSize}px` }"
      >
        こんにちは！これはメッセージ外観プレビューです。
        <br />
        <strong class="font-semibold">太字</strong>や<em>斜体</em>、<code
          class="text-foreground rounded bg-[color-mix(in_srgb,var(--foreground)_12%,var(--background))] px-1 py-0.5 font-['Courier_New',Courier,monospace] text-[0.875em]"
          >コード</code
        >も表示されます。
      </div>
      <div class="text-muted-foreground mt-2 text-sm">
        {{ formatMessageTimestamp(Date.now()) }}
      </div>
    </div>

    <div
      class="border-border relative mr-2 max-w-full transform-[translateZ(0)] border wrap-break-word hyphens-auto shadow-sm transition-all duration-200 sm:mr-4 md:mr-8"
      :style="getBubbleStyle(appearance, appearance.assistantBubbleColor, 0.35)"
    >
      <div class="mt-3 space-y-2">
        <img
          src="/placeholder.svg"
          alt="Sample preview"
          loading="lazy"
          decoding="async"
          class="bg-background border-foreground/12 block h-auto max-w-full border"
          :style="previewImageStyle"
        />
      </div>

      <div
        class="border-border bg-muted/70 text-foreground mt-3 rounded-md border p-3 leading-normal shadow-sm"
        :style="{ ...textStyle, fontSize: `${appearance.functionCallFontSize}px` }"
      >
        <div class="text-primary flex items-center justify-between font-medium">
          <span>summarizeDocument</span>
          <span class="bg-primary/10 text-primary rounded px-2 py-0.5 text-xs">42ms</span>
        </div>
        <pre
          class="text-foreground mt-2 overflow-x-auto rounded border border-[color-mix(in_srgb,var(--primary)_25%,var(--border))] bg-[color-mix(in_srgb,var(--foreground)_8%,var(--background))] p-2 leading-normal"
          :style="{ ...textStyle, fontSize: `${Math.max(appearance.functionCallFontSize - 1, 10)}px` }"
        >
{"url": "https://example.com"}</pre>
      </div>

      <div
        class="border-border bg-muted/70 text-foreground mt-3 rounded-md border p-3 leading-[1.55]"
        :style="{ ...textStyle, fontSize: `${appearance.thoughtFontSize}px` }"
      >
        <div class="text-muted-foreground mb-1 flex items-center gap-2 font-medium">
          <Icon
            icon="material-symbols:psychology"
            class="text-primary h-4 w-4"
          />
          思考プロセス
        </div>
        <p class="text-muted-foreground whitespace-pre-wrap">ユーザーの質問意図を分析し、回答の構造を設計します。</p>
      </div>

      <div class="text-muted-foreground mt-2 text-sm">
        {{ formatMessageTimestamp(Date.now() - 60000) }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { computed } from 'vue'
import { getBubbleStyle, getImageMargins, type MessageAppearance } from '~/lib/appearance'
import { formatMessageTimestamp } from '~/lib/format'

const props = defineProps<{
  appearance: MessageAppearance
}>()

const textStyle = computed(() => ({ fontFamily: props.appearance.fontFamily || 'var(--message-font-family)' }))

const previewImageStyle = computed(() => {
  const { imageWidthPercent, bubbleRadius, imageJustify } = props.appearance
  const margins = getImageMargins(imageJustify)
  return {
    width: `${imageWidthPercent ?? 100}%`,
    borderRadius: `${Math.max(bubbleRadius - 4, 4)}px`,
    marginInlineStart: margins.start,
    marginInlineEnd: margins.end,
  }
})
</script>
