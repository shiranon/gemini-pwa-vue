<template>
  <Input
    v-model="apiKey"
    type="password"
    :placeholder="`${prefix}...`"
    :class="{ 'border-destructive': !isValid }"
  />
  <div class="absolute inset-y-0 right-0 flex items-center pr-3">
    <div
      class="h-2 w-2 rounded-full"
      :class="isValid ? 'bg-primary' : 'bg-destructive'"
      :title="isValid ? 'APIキーが設定されています' : 'APIキーが必要です'"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Input } from '~/components/ui/input'

const props = defineProps<{
  /** 正しいキーの先頭の文字列 */
  prefix: string
}>()

const apiKey = defineModel<string>({ required: true })
const isValid = computed(() => apiKey.value.startsWith(props.prefix))
</script>
