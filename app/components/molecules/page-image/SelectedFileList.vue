<template>
  <div class="space-y-2">
    <h4 class="text-sm font-medium">選択されたファイル</h4>
    <div class="max-h-40 space-y-1 overflow-y-auto">
      <div
        v-for="file in files"
        :key="file.name"
        class="border-border bg-muted/50 flex items-center justify-between rounded border p-2"
      >
        <div class="flex items-center gap-2">
          <Icon
            icon="material-symbols:image"
            class="h-4 w-4"
          />
          <span class="text-sm">{{ file.name }}</span>
          <span class="text-muted-foreground text-xs"> ({{ formatFileSize(file.size) }}) </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          @click="emit('remove', file)"
        >
          <Icon
            icon="material-symbols:close"
            class="h-3 w-3"
          />
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'
import { formatFileSize } from '~/lib/format'

defineProps<{ files: File[] }>()

const emit = defineEmits<{ remove: [file: File] }>()
</script>
