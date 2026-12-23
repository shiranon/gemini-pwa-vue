<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>チャットのインポート</DialogTitle>
        <DialogDescription> エクスポートしたJSONファイルを選択してください </DialogDescription>
      </DialogHeader>

      <div class="space-y-4">
        <div
          class="border-border hover:border-primary/40 rounded-lg border-2 border-dashed p-6 text-center transition-colors"
          @drop.prevent="handleDrop"
          @dragover.prevent
          @dragenter.prevent
        >
          <Icon
            icon="material-symbols:upload"
            class="text-muted-foreground mx-auto mb-2 h-8 w-8"
          />
          <p class="text-muted-foreground text-sm">ファイルをドラッグ&ドロップするか、クリックして選択</p>
          <input
            ref="fileInput"
            type="file"
            accept=".json"
            class="hidden"
            @change="selectedFile = fileInput?.files?.[0] ?? selectedFile"
          />
          <Button
            variant="outline"
            size="sm"
            class="mt-2"
            @click="fileInput?.click()"
          >
            ファイルを選択
          </Button>
        </div>

        <div
          v-if="selectedFile"
          class="bg-muted rounded-lg p-3"
        >
          <div class="flex items-center gap-2">
            <Icon
              icon="material-symbols:description"
              class="text-primary h-4 w-4"
            />
            <span class="text-sm font-medium">{{ selectedFile.name }}</span>
            <Button
              variant="ghost"
              size="sm"
              class="ml-auto h-6 w-6 p-0"
              @click="clearFile"
            >
              <Icon
                icon="material-symbols:close"
                class="h-4 w-4"
              />
            </Button>
          </div>
          <p class="text-muted-foreground mt-1 text-xs">
            {{ formatFileSize(selectedFile.size) }}
          </p>
        </div>
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          @click="isOpen = false"
        >
          キャンセル
        </Button>
        <Button
          :disabled="!selectedFile"
          @click="handleImport"
        >
          インポート
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { shallowRef, useTemplateRef, watch } from 'vue'
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { formatFileSize } from '~/lib/format'

const isOpen = defineModel<boolean>({ default: false })
const emit = defineEmits<{ import: [file: File] }>()

const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
const selectedFile = shallowRef<File | null>(null)

const clearFile = () => {
  selectedFile.value = null
  // 同じファイルを選び直せるようにする
  if (fileInput.value) fileInput.value.value = ''
}

watch(isOpen, clearFile)

const handleDrop = (event: DragEvent) => {
  const file = event.dataTransfer?.files[0]
  if (file?.type === 'application/json') selectedFile.value = file
}

const handleImport = () => {
  if (selectedFile.value) emit('import', selectedFile.value)
  isOpen.value = false
}
</script>
