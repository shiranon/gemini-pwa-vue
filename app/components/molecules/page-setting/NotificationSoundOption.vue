<template>
  <div
    class="flex cursor-pointer items-center justify-between rounded-lg border-2 p-3 transition-all"
    :class="selected ? 'border-blue-500' : 'border-gray-200'"
    @click="emit('select')"
  >
    <div class="flex min-w-0 flex-1 items-center gap-3">
      <div
        class="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border-2"
        :class="selected ? 'border-blue-500' : 'border-gray-300'"
      >
        <div
          v-if="selected"
          class="h-2 w-2 rounded-full bg-blue-500"
        />
      </div>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium">{{ name }}</p>
        <p
          v-if="detail"
          class="text-xs text-gray-500"
        >
          {{ detail }}
        </p>
      </div>
    </div>
    <div class="flex flex-shrink-0 items-center gap-1">
      <button
        type="button"
        class="rounded-lg p-2 transition-colors hover:bg-gray-200"
        @click.stop="emit('preview')"
      >
        <Icon
          icon="material-symbols:play-arrow"
          class="h-5 w-5 text-gray-600"
        />
      </button>
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'

defineProps<{
  name: string
  detail?: string
  selected: boolean
}>()

const emit = defineEmits<{
  select: []
  preview: []
}>()
</script>
