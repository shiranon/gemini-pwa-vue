<template>
  <div
    class="border-border bg-card group relative rounded-lg border p-2 transition-all duration-200 hover:shadow-lg"
    :class="{ 'ring-primary ring-2': selected }"
  >
    <div
      class="absolute top-2 left-2 z-10 cursor-pointer"
      @click="emit('toggle')"
    >
      <SelectionMark :selected="selected" />
    </div>

    <div
      class="aspect-square cursor-pointer overflow-hidden rounded"
      @click="emit('preview')"
    >
      <img
        :src="toDataUrl(image)"
        :alt="`${image.expression}の画像`"
        class="h-full w-full object-cover"
      />
    </div>

    <div class="mt-2 text-center">
      <div class="truncate text-sm font-medium">{{ image.expression }}</div>
      <div class="text-muted-foreground text-xs">{{ formatFileSize(image.size) }}</div>
    </div>

    <div class="absolute top-2 right-2 opacity-0 transition-opacity group-hover:opacity-100">
      <Button
        variant="destructive"
        size="sm"
        @click="emit('delete')"
      >
        <Icon
          icon="material-symbols:delete"
          class="h-3 w-3"
        />
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import SelectionMark from '~/components/molecules/page-image/SelectionMark.vue'
import { Button } from '~/components/ui/button'
import { formatFileSize } from '~/lib/format'
import { toDataUrl } from '~/lib/imageDataUrl'
import type { CharacterImageRecord } from '~/types/database'

defineProps<{
  image: CharacterImageRecord
  selected: boolean
}>()

const emit = defineEmits<{
  toggle: []
  preview: []
  delete: []
}>()
</script>
