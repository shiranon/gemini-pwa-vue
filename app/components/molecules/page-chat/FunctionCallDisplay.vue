<template>
  <details
    class="border-border bg-muted/70 mt-3 rounded-lg border transition-colors duration-200"
    :open="open"
    :style="functionCallStyle"
  >
    <summary class="text-muted-foreground hover:bg-muted hover:text-foreground flex cursor-pointer items-center gap-2 rounded-t-lg px-3 py-2 font-medium transition-colors select-none">
      <Icon
        icon="material-symbols:settings"
        class="text-primary h-4 w-4"
      />
      ツール使用 ({{ functionCalls.length }}件)
    </summary>
    <ul class="list-none space-y-3 p-3 pt-0">
      <li
        v-for="({ call, result }, index) in callsWithResults"
        :key="`${call.name}-${index}`"
        class="border-border bg-card rounded-md border p-3 shadow-sm transition-colors"
      >
        <div class="mb-2 flex items-center justify-between">
          <span class="text-primary font-mono font-semibold">{{ call.name }}</span>
          <span
            v-if="result?.executionTime"
            class="bg-muted text-muted-foreground rounded px-2 py-1 text-xs"
          >
            {{ result.executionTime }}ms
          </span>
        </div>

        <div
          v-if="Object.keys(call.args).length > 0"
          class="mb-2"
        >
          <strong class="text-foreground font-medium">引数:</strong>
          <pre
            class="border-border bg-muted/80 text-foreground mt-1 overflow-x-auto rounded border p-2"
            :style="codeBlockStyle"
            >{{ JSON.stringify(call.args, null, 2) }}</pre>
        </div>

        <div
          v-if="result"
          class="mt-2"
        >
          <div
            v-if="result.error"
            class="text-destructive flex items-start gap-2"
          >
            <Icon
              icon="material-symbols:error"
              class="mt-0.5 h-4 w-4 flex-shrink-0"
            />
            <span>エラー: {{ result.error }}</span>
          </div>
          <div
            v-else
            class="text-primary"
          >
            <Icon
              icon="material-symbols:check-circle"
              class="text-primary mr-2 inline h-4 w-4"
            />
            <pre
              class="border-primary/40 bg-primary/10 text-primary mt-1 overflow-x-auto rounded border p-2"
              :style="codeBlockStyle"
              >{{ formatResult(result.result) }}</pre>
          </div>
        </div>
      </li>
    </ul>
  </details>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import type { FunctionCall, FunctionCallResult } from '~/types/function-calling'
import { useSettingsStore } from '~/stores/settings'

const {
  functionCalls,
  functionResults = [],
  open = false,
  fontSize,
} = defineProps<{
  functionCalls: FunctionCall[]
  functionResults?: FunctionCallResult[]
  open?: boolean
  fontSize?: number
}>()

const { messageAppearanceSettings } = storeToRefs(useSettingsStore())

const callsWithResults = computed(() => functionCalls.map((call, index) => ({ call, result: functionResults[index] })))

const effectiveFontSize = computed(() => fontSize ?? messageAppearanceSettings.value.functionCallFontSize)

const toTextStyle = (size: number) => ({
  fontSize: `${size}px`,
  fontFamily: 'var(--message-font-family)',
  lineHeight: 1.55,
})
const functionCallStyle = computed(() => toTextStyle(effectiveFontSize.value))
const codeBlockStyle = computed(() => toTextStyle(Math.max(effectiveFontSize.value - 1, 10)))

const formatResult = (result: unknown): string => (typeof result === 'string' ? result : JSON.stringify(result, null, 2))
</script>
