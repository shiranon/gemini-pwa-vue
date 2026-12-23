<template>
  <Slider
    :model-value="[model ?? fallback]"
    :min="min"
    :max="max"
    :step="step"
    :disabled="disabled"
    @update:model-value="(values) => (model = values?.[0] ?? fallback)"
  />
</template>

<script setup lang="ts">
import { Slider } from '~/components/ui/slider'

withDefaults(
  defineProps<{
    min: number
    max: number
    step: number
    /** 未設定 (null) のときの位置 */
    fallback?: number
    disabled?: boolean
  }>(),
  { fallback: 0 }
)

const model = defineModel<number | null>({ required: true })
</script>
