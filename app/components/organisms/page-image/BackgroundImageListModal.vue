<template>
  <Dialog
    default-open
    @update:open="emit('close')"
  >
    <DialogContent class="flex h-[80vh] min-h-[600px] w-full max-w-[95vw] flex-col overflow-hidden sm:max-w-3xl">
      <DialogHeader class="flex-shrink-0">
        <DialogTitle>背景画像管理</DialogTitle>
        <DialogDescription>{{ category.name }}の画像</DialogDescription>
      </DialogHeader>

      <div
        v-if="error"
        class="border-destructive bg-destructive/10 text-destructive mx-4 rounded-md border p-3 text-sm"
      >
        {{ error }}
      </div>

      <div class="flex flex-1 flex-col overflow-hidden">
        <ImageListToolbar
          :selected-count="selectedIds.size"
          @add="isUploadOpen = true"
          @delete-selected="deleteSelectedImages"
          @select-all="selectAll(images)"
          @clear-selection="clearSelection"
        />

        <div
          v-if="images.length > 0"
          class="max-h-[65vh] min-h-0 flex-1 overflow-y-auto"
        >
          <div class="grid grid-cols-2 gap-3 px-2 sm:grid-cols-3">
            <div
              v-for="image in images"
              :key="image.id"
              class="border-border bg-card group relative cursor-pointer rounded-lg border p-2 transition-all duration-200 hover:shadow-lg"
              :class="{ 'ring-primary ring-2': selectedIds.has(image.id) }"
              @click="toggleSelection(image.id)"
            >
              <div class="absolute top-2 left-2 z-10">
                <div
                  class="bg-background/80 flex h-6 w-6 items-center justify-center rounded-md border-2 transition-all"
                  :class="selectedIds.has(image.id) ? 'border-primary bg-primary' : 'border-border'"
                >
                  <Icon
                    v-if="selectedIds.has(image.id)"
                    icon="material-symbols:check"
                    class="text-primary-foreground h-4 w-4"
                  />
                </div>
              </div>

              <div class="aspect-square w-full overflow-hidden rounded-md">
                <img
                  :src="toDataUrl(image)"
                  :alt="image.name"
                  class="h-full w-full object-cover"
                />
              </div>

              <div class="mt-2 text-center">
                <p class="text-foreground line-clamp-1 text-sm font-medium">{{ image.name }}</p>
                <p class="text-muted-foreground text-xs">{{ formatFileSize(image.size) }}</p>
              </div>
            </div>
          </div>
        </div>

        <div
          v-else
          class="flex flex-1 flex-col items-center justify-center text-center"
        >
          <Icon
            icon="material-symbols:image-not-supported"
            class="text-muted-foreground mb-4 h-16 w-16"
          />
          <p class="text-muted-foreground mb-4 text-sm">まだ画像がありません</p>
          <Button
            variant="outline"
            @click="isUploadOpen = true"
          >
            <Icon
              icon="material-symbols:add"
              class="mr-2 h-4 w-4"
            />
            最初の画像を追加
          </Button>
        </div>
      </div>

      <div class="flex-shrink-0 border-t pt-4">
        <div class="flex justify-end">
          <Button
            variant="outline"
            @click="emit('close')"
          >
            閉じる
          </Button>
        </div>
      </div>
    </DialogContent>

    <BackgroundImageUploadModal
      v-if="isUploadOpen"
      :category="category"
      @close="isUploadOpen = false"
      @uploaded="finishUpload"
    />
    <ConfirmDialog
      v-model="isConfirmOpen"
      :title="confirmTitle"
      :message="confirmMessage"
      @confirm="answerConfirm(true)"
    />
  </Dialog>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Icon } from '@iconify/vue'
import ConfirmDialog from '~/components/molecules/dialogs/ConfirmDialog.vue'
import ImageListToolbar from '~/components/molecules/page-image/ImageListToolbar.vue'
import BackgroundImageUploadModal from '~/components/organisms/page-image/BackgroundImageUploadModal.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { useBackgroundImages } from '~/composables/useBackgroundImages'
import { useConfirmDialog } from '~/composables/useConfirmDialog'
import { useSelection } from '~/composables/useSelection'
import { formatFileSize } from '~/lib/format'
import { toDataUrl } from '~/lib/imageDataUrl'
import type { BackgroundCategoryRecord, BackgroundImageRecord } from '~/types/database'

const props = defineProps<{ category: BackgroundCategoryRecord }>()

const emit = defineEmits<{
  close: []
  /** 画像が増減した */
  updated: []
}>()

const { getCategoryImages, deleteImage, error } = useBackgroundImages()
const { isConfirmOpen, confirmTitle, confirmMessage, showConfirm, answerConfirm } = useConfirmDialog()
const { selectedIds, toggleSelection, selectAll, clearSelection } = useSelection()

const images = ref<BackgroundImageRecord[]>([])
const isUploadOpen = ref(false)

const loadImages = async () => {
  images.value = await getCategoryImages(props.category.id)
}

const deleteSelectedImages = async () => {
  const confirmed = await showConfirm(`選択した${selectedIds.value.size}件の画像を削除しますか？`, '画像の削除')
  if (!confirmed) return
  await Promise.all([...selectedIds.value].map(deleteImage))
  await loadImages()
  clearSelection()
  emit('updated')
}

const finishUpload = async () => {
  await loadImages()
  isUploadOpen.value = false
  emit('updated')
}

onMounted(loadImages)
</script>
