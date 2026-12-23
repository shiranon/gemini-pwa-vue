<template>
  <div>
    <label class="text-sm font-medium">{{ label }}名</label>
    <Input
      v-model="name"
      :placeholder="`${label}名を入力${nameHint}`"
      class="mt-1"
      :disabled="disabled"
    />
  </div>

  <div>
    <label class="text-sm font-medium">説明（任意）</label>
    <textarea
      v-model="description"
      :placeholder="`${label}の説明を入力`"
      class="border-border bg-background text-foreground placeholder:text-muted-foreground ring-offset-background focus-visible:ring-ring mt-1 flex min-h-[80px] w-full rounded-md border px-3 py-2 text-sm file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      :disabled="disabled"
    />
  </div>
</template>

<script setup lang="ts">
import { Input } from '~/components/ui/input'

withDefaults(
  defineProps<{
    /** 「キャラクター」など、入力する対象の呼び名 */
    label: string
    nameHint?: string
    disabled?: boolean
  }>(),
  { nameHint: '' }
)

const name = defineModel<string>('name', { required: true })
const description = defineModel<string>('description', { required: true })
</script>
