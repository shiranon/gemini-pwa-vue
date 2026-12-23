<template>
  <div class="mt-3 space-y-2">
    <div class="text-muted-foreground text-sm font-medium">添付ファイル ({{ attachments.length }})</div>
    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <div
        v-for="file in attachments"
        :key="file.id"
        class="bg-muted/60 border-border flex items-center gap-3 rounded-lg border p-3"
      >
        <img
          v-if="getImageUrl(file)"
          :src="getImageUrl(file)"
          :alt="file.name"
          class="h-auto w-20 flex-shrink-0 rounded object-cover"
        />
        <Icon
          v-else
          :icon="getAttachmentIcon(file)"
          class="text-muted-foreground h-6 w-6 flex-shrink-0"
        />

        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium">{{ file.name }}</p>
          <p class="text-muted-foreground text-xs">{{ formatFileSize(file.size) }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { getAttachmentIcon, getImageUrl } from '~/lib/chat/attachment'
import { formatFileSize } from '~/lib/format'
import type { AttachedFile } from '~/types/chat'

defineProps<{ attachments: AttachedFile[] }>()
</script>
