<template>
  <div class="border-border bg-muted overflow-hidden rounded-lg border">
    <div class="grid grid-cols-1 gap-0 md:grid-cols-2">
      <div class="bg-muted/80 relative h-40 w-full">
        <img
          :src="settings.backgroundImageDataUrl ?? undefined"
          alt="背景プレビュー"
          class="h-full w-full object-cover"
        />
        <div
          class="absolute inset-0"
          :style="{ backgroundColor: hexToRgba(settings.overlayColor || '#000000', settings.overlayOpacity) }"
        />
        <!-- メッセージバブルの簡易プレビュー -->
        <div class="pointer-events-none absolute inset-0">
          <div
            class="border-foreground/15 text-foreground absolute bottom-3 left-3 max-w-[70%] border font-(family-name:--message-font-family) text-xs shadow-sm"
            :style="{ ...bubbleShape, backgroundColor: hexToRgba(settings.assistantBubbleColor || '#ffffff', settings.messageOpacity) }"
          >
            これはアシスタントのメッセージプレビューです。
          </div>
          <div
            class="border-primary/30 text-foreground absolute right-3 bottom-16 max-w-[70%] border font-(family-name:--message-font-family) text-xs shadow-sm"
            :style="{ ...bubbleShape, backgroundColor: hexToRgba(settings.userBubbleColor || '#eff6ff', settings.messageOpacity) }"
          >
            これはユーザーのメッセージプレビューです。
          </div>
        </div>
      </div>
      <div class="text-muted-foreground p-3 text-sm">
        <p class="mb-1">オーバーレイ: {{ toPercent(settings.overlayOpacity) }}%</p>
        <p>メッセージ不透明度: {{ toPercent(settings.messageOpacity) }}%</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { toPercent } from '~/lib/calc'
import { hexToRgba } from '~/lib/color'

const { settings } = useSettingsDraft()

const bubbleShape = computed(() => ({
  borderRadius: `${settings.value.messageBubbleRadius}px`,
  padding: `${settings.value.messageBubblePaddingY}px ${settings.value.messageBubblePaddingX}px`,
}))
</script>
