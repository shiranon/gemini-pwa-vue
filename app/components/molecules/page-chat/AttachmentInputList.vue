<template>
  <div
    v-if="attachedFiles.length > 0"
    class="bg-muted/60 border-border flex flex-col gap-3 rounded-lg border border-dashed p-3"
  >
    <div
      v-for="file in attachedFiles"
      :key="file.id"
      class="bg-background/80 flex items-center justify-between gap-3 rounded-md px-3 py-2"
    >
      <div class="flex min-w-0 flex-1 items-center gap-3">
        <img
          v-if="getImageUrl(file)"
          :src="getImageUrl(file)"
          :alt="file.name"
          class="h-auto w-20 flex-shrink-0 rounded object-cover"
        />
        <Icon
          v-else
          :icon="getAttachmentIcon(file)"
          class="text-muted-foreground h-4 w-4 flex-shrink-0"
        />
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium">{{ file.name }}</p>
          <p class="text-muted-foreground text-xs">{{ formatFileSize(file.size) }}</p>
          <pre
            v-if="getTextPreview(file) !== undefined"
            class="bg-muted/30 mt-2 max-h-24 overflow-y-auto rounded border p-2 text-xs whitespace-pre-wrap"
            >{{ getTextPreview(file) }}</pre>
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        class="h-8 w-8"
        @click="chatStore.removeAttachment(file.id)"
      >
        <Icon
          icon="mdi:close"
          class="h-4 w-4"
        />
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { storeToRefs } from 'pinia'
import { Button } from '~/components/ui/button'
import { getAttachmentIcon, getImageUrl, getTextPreview } from '~/lib/chat/attachment'
import { formatFileSize } from '~/lib/format'
import { useChatStore } from '~/stores/chat'

const chatStore = useChatStore()
const { attachedFiles } = storeToRefs(chatStore)
</script>
