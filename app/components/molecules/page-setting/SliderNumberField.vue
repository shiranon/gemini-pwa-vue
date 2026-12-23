<template>
  <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
    <span
      v-if="label"
      class="text-muted-foreground w-32 text-sm"
      >{{ label }}</span
    >
    <Slider
      :model-value="[model]"
      :min="min"
      :max="max"
      :step="1"
      class="flex-1"
      @update:model-value="(values) => update(values?.[0])"
    />
    <Input
      :model-value="model"
      type="number"
      class="w-24"
      :min="min"
      :max="max"
      @update:model-value="update"
    />
    <span
      v-if="unit"
      class="text-muted-foreground text-sm"
      >{{ unit }}</span
    >
  </div>
</template>

<script setup lang="ts">
import { Input } from '~/components/ui/input'
import { Slider } from '~/components/ui/slider'
import { clampInput } from '~/lib/calc'

const props = defineProps<{
  label?: string
  min: number
  max: number
  unit?: string
}>()

const model = defineModel<number>({ required: true })

const update = (input: string | number | undefined) => {
  model.value = clampInput(input, props) ?? model.value
}
</script>
