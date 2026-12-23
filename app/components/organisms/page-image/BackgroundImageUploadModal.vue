<template>
  <Dialog
    default-open
    @update:open="emit('close')"
  >
    <DialogContent class="mx-4 max-w-2xl">
      <DialogHeader>
        <DialogTitle>画像を追加</DialogTitle>
        <DialogDescription>{{ category.name }}に画像を追加します</DialogDescription>
      </DialogHeader>

      <div
        v-if="error"
        class="border-destructive bg-destructive/10 text-destructive rounded-md border p-3 text-sm"
      >
        {{ error }}
      </div>

      <div class="space-y-4">
        <div>
          <label class="mb-2 block text-sm font-medium">画像ファイルを選択</label>
          <input
            ref="fileInput"
            type="file"
            accept="image/*"
            multiple
            class="border-border bg-background text-foreground ring-offset-background focus-visible:ring-ring file:border-border file:bg-muted file:text-foreground w-full cursor-pointer rounded-md border text-sm file:mr-4 file:rounded-l-md file:border-0 file:border-r file:px-4 file:py-2 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="isUploading"
            @change="addSelectedFiles"
          />
          <p class="text-muted-foreground mt-1 text-xs">複数のファイルを選択できます（PNG, JPG, WEBP対応）</p>
        </div>

        <!-- 選択された画像のプレビューとフォーム -->
        <div
          v-if="selectedImages.length > 0"
          class="max-h-[50vh] space-y-3 overflow-y-auto rounded-md border p-4"
        >
          <div
            v-for="image in selectedImages"
            :key="image.previewUrl"
            class="border-border flex items-start gap-3 rounded-md border p-3"
          >
            <div class="flex-shrink-0">
              <img
                :src="image.previewUrl"
                :alt="image.name"
                class="h-20 w-20 rounded-md object-cover"
              />
            </div>

            <div class="flex-1 space-y-2">
              <div>
                <label class="text-xs font-medium">画像名</label>
                <Input
                  v-model="image.name"
                  placeholder="画像名を入力"
                  class="mt-1"
                  :disabled="isUploading"
                />
              </div>
              <div class="text-muted-foreground text-xs">ファイルサイズ: {{ formatFileSize(image.file.size) }}</div>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="text-destructive hover:text-destructive flex-shrink-0"
              :disabled="isUploading"
              @click="removeImage(image.previewUrl)"
            >
              <Icon
                icon="material-symbols:close"
                class="h-4 w-4"
              />
            </Button>
          </div>
        </div>

        <div
          v-if="isUploading"
          class="flex items-center gap-2"
        >
          <Icon
            icon="material-symbols:loading"
            class="h-5 w-5 animate-spin"
          />
          <span class="text-sm">アップロード中... ({{ uploadedCount }}/{{ selectedImages.length }})</span>
        </div>
      </div>

      <div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          class="w-full sm:w-auto"
          :disabled="isUploading"
          @click="emit('close')"
        >
          キャンセル
        </Button>
        <Button
          type="button"
          class="w-full sm:w-auto"
          :disabled="selectedImages.length === 0 || isUploading"
          @click="submit"
        >
          <BusyIcon
            icon="material-symbols:upload"
            :is-busy="isUploading"
          />
          アップロード ({{ selectedImages.length }}件)
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Icon } from '@iconify/vue'
import BusyIcon from '~/components/molecules/page-image/BusyIcon.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { useBackgroundUpload } from '~/composables/useBackgroundUpload'
import { useFunctionCalling } from '~/composables/useFunctionCalling'
import { formatFileSize } from '~/lib/format'
import type { BackgroundCategoryRecord } from '~/types/database'

const props = defineProps<{ category: BackgroundCategoryRecord }>()

const emit = defineEmits<{
  close: []
  uploaded: []
}>()

const { selectedImages, isUploading, uploadedCount, error, addFiles, removeImage, upload } = useBackgroundUpload(() => props.category.id)
const { refreshManageBackgroundDeclaration } = useFunctionCalling()
const fileInput = useTemplateRef('fileInput')

const addSelectedFiles = () => {
  if (!fileInput.value) return
  addFiles([...(fileInput.value.files ?? [])])
  // 同じファイルを選び直せるようにする
  fileInput.value.value = ''
}

const submit = async () => {
  if (!(await upload())) return
  emit('uploaded')
  // 失敗は useFunctionCalling が記録する。画像は保存済みなので続行する
  await refreshManageBackgroundDeclaration().catch(() => {})
}
</script>
