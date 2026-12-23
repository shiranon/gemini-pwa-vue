<template>
  <div class="flex items-start justify-between space-x-2">
    <div class="flex-1 space-y-0.5">
      <Label
        :for="toggleId"
        class="text-foreground text-sm font-medium"
      >
        {{ label }}
        <span
          v-if="required"
          class="text-destructive ml-1"
          >*</span
        >
      </Label>
      <p
        v-if="description"
        class="text-muted-foreground text-xs"
      >
        {{ description }}
      </p>
      <div
        v-if="$slots.help"
        class="text-muted-foreground mt-2 text-xs"
      >
        <slot name="help" />
      </div>
    </div>

    <Switch
      :id="toggleId"
      v-model="isEnabled"
      :disabled="disabled"
    />
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { Switch } from '~/components/ui/switch'
import { Label } from '~/components/ui/label'

defineProps<{
  label: string
  description?: string
  required?: boolean
  disabled?: boolean
}>()

const isEnabled = defineModel<boolean>({ required: true })
const toggleId = useId()
</script>
