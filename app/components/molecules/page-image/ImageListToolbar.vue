<template>
  <div class="mb-4 flex-shrink-0">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          @click="emit('add')"
        >
          <Icon
            icon="material-symbols:add"
            class="h-4 w-4"
          />
          画像を追加
        </Button>
        <Button
          v-if="selectedCount > 0"
          variant="destructive"
          size="sm"
          @click="emit('delete-selected')"
        >
          <Icon
            icon="material-symbols:delete"
            class="h-4 w-4"
          />
          選択削除 ({{ selectedCount }})
        </Button>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ToolbarButton
          icon="material-symbols:select-all"
          @click="emit('select-all')"
        >
          すべて選択
        </ToolbarButton>
        <ToolbarButton
          icon="material-symbols:clear-all"
          @click="emit('clear-selection')"
        >
          選択解除
        </ToolbarButton>
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import ToolbarButton from '~/components/molecules/page-image/ToolbarButton.vue'
import { Button } from '~/components/ui/button'

defineProps<{ selectedCount: number }>()

const emit = defineEmits<{
  add: []
  'delete-selected': []
  'select-all': []
  'clear-selection': []
}>()
</script>
