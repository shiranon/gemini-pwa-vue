<template>
  <Select
    :model-value="model"
    :disabled="disabled"
    @update:model-value="select"
  >
    <SelectTrigger>
      <SelectValue :placeholder="placeholder" />
    </SelectTrigger>
    <SelectContent>
      <SelectItem
        v-for="option in options"
        :key="option.value"
        :value="option.value"
      >
        {{ option.label }}
      </SelectItem>
    </SelectContent>
  </Select>
</template>

<script setup lang="ts" generic="T extends string">
import type { AcceptableValue } from 'reka-ui'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'

const props = defineProps<{
  placeholder: string
  options: readonly { value: T; label: string }[]
  disabled?: boolean
}>()

const model = defineModel<T>({ required: true })

const select = (value: AcceptableValue) => {
  const option = props.options.find((candidate) => candidate.value === value)
  if (option) model.value = option.value
}
</script>
