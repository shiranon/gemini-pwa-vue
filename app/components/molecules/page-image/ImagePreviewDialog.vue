<template>
  <Dialog
    v-if="image"
    default-open
    @update:open="image = null"
  >
    <DialogContent class="flex max-h-[90vh] max-w-[90vw] flex-col items-center justify-center p-4 sm:max-w-3xl">
      <DialogHeader class="w-full flex-shrink-0">
        <DialogTitle>{{ image.expression }}</DialogTitle>
        <DialogDescription>{{ formatFileSize(image.size) }}</DialogDescription>
      </DialogHeader>
      <div class="flex flex-1 items-center justify-center overflow-hidden">
        <img
          :src="toDataUrl(image)"
          :alt="`${image.expression}の画像`"
          class="max-h-[70vh] max-w-full rounded object-contain"
        />
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { formatFileSize } from '~/lib/format'
import { toDataUrl } from '~/lib/imageDataUrl'
import type { CharacterImageRecord } from '~/types/database'

const image = defineModel<CharacterImageRecord | null>({ required: true })
</script>
