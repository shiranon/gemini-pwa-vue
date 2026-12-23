<template>
  <div class="flex items-center gap-4">
    <div class="text-muted-foreground min-w-[120px] text-sm">{{ toPercent(model) }}%</div>
    <Slider
      :model-value="[model]"
      :min="min"
      :max="max"
      :step="0.05"
      class="flex-1"
      @update:model-value="(values) => (model = values?.[0] ?? model)"
    />
  </div>
</template>

<script setup lang="ts">
import { Slider } from '~/components/ui/slider'
import { toPercent } from '~/lib/calc'

defineProps<{
  min: number
  max: number
}>()

const model = defineModel<number>({ required: true })
</script>
