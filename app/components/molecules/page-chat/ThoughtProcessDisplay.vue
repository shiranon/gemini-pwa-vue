<template>
  <div class="border-border mt-3 border-t pt-3">
    <details class="group">
      <summary
        class="text-muted-foreground hover:text-foreground flex cursor-pointer items-center gap-1 font-medium transition-colors duration-200 select-none"
        :style="textStyle"
      >
        <Icon
          icon="material-symbols:psychology"
          class="text-primary h-4 w-4"
        />
        思考プロセス
        <Icon
          icon="material-symbols:expand-more"
          class="h-4 w-4 transition-transform group-open:rotate-180"
        />
      </summary>
      <div
        class="border-border bg-muted/70 text-foreground mt-2 rounded-md border p-3 leading-[1.55] whitespace-pre-wrap"
        :style="textStyle"
      >
        {{ text }}
      </div>
    </details>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { computed } from 'vue'

const { fontSize = 13 } = defineProps<{
  text: string
  fontSize?: number
}>()

const textStyle = computed(() => ({
  fontSize: `${fontSize}px`,
  fontFamily: 'var(--message-font-family)',
}))
</script>
