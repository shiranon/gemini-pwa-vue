<template>
  <Dialog
    default-open
    @update:open="emit('close')"
  >
    <DialogContent class="flex h-[80vh] min-h-[600px] w-full max-w-[95vw] flex-col overflow-hidden sm:max-w-3xl">
      <DialogHeader class="flex-shrink-0">
        <DialogTitle>キャラクター画像管理</DialogTitle>
        <DialogDescription>{{ character.name }}の衣装と画像</DialogDescription>
      </DialogHeader>

      <div
        v-if="error"
        class="border-destructive bg-destructive/10 text-destructive mx-4 rounded-md border p-3 text-sm"
      >
        {{ error }}
      </div>

      <div class="flex flex-1 flex-col overflow-hidden">
        <div
          v-if="outfits.length > 0"
          class="flex flex-col space-y-4"
        >
          <OutfitTabs
            v-model:selected-id="selectedOutfitId"
            :outfits="outfits"
            @add="isCreateOpen = true"
          />

          <!-- 選択された衣装の画像一覧 -->
          <div
            v-if="selectedOutfit"
            class="flex flex-1 flex-col overflow-hidden"
          >
            <ImageListToolbar
              :selected-count="selectedIds.size"
              @add="isUploadOpen = true"
              @delete-selected="confirmDeleteSelected"
              @select-all="selectAll"
              @clear-selection="clearSelection"
            >
              <ToolbarButton
                icon="material-symbols:edit"
                @click="editingOutfit = selectedOutfit"
              >
                衣装を編集
              </ToolbarButton>
              <ToolbarButton
                icon="material-symbols:delete"
                @click="confirmDeleteOutfit(selectedOutfit)"
              >
                衣装を削除
              </ToolbarButton>
            </ImageListToolbar>

            <div
              v-if="images.length > 0"
              class="max-h-[65vh] min-h-0 flex-1 overflow-y-auto"
            >
              <div class="grid grid-cols-2 gap-3 px-2 sm:grid-cols-3">
                <OutfitImageCard
                  v-for="image in images"
                  :key="image.id"
                  :image="image"
                  :selected="selectedIds.has(image.id)"
                  @toggle="toggleSelection(image.id)"
                  @preview="previewingImage = image"
                  @delete="confirmDeleteImage(image)"
                />
              </div>
            </div>
            <div
              v-else
              class="flex max-h-[50vh] min-h-0 flex-1 items-center justify-center"
            >
              <EmptyState
                icon="material-symbols:image"
                title="画像がありません"
                description="最初の画像をアップロードしてください"
              >
                <Button @click="isUploadOpen = true">
                  <Icon
                    icon="material-symbols:add"
                    class="mr-2 h-4 w-4"
                  />
                  画像をアップロード
                </Button>
              </EmptyState>
            </div>
          </div>
        </div>

        <div
          v-else
          class="flex flex-1 items-center justify-center"
        >
          <EmptyState
            icon="material-symbols:checkroom"
            title="衣装がありません"
            description="最初の衣装を作成してください"
          >
            <Button @click="isCreateOpen = true">
              <Icon
                icon="material-symbols:add"
                class="mr-2 h-4 w-4"
              />
              衣装を追加
            </Button>
          </EmptyState>
        </div>
      </div>
    </DialogContent>

    <OutfitEditModal
      v-model="editingOutfit"
      @updated="loadOutfits"
    />
    <ExpressionUploadModal
      v-if="isUploadOpen && selectedOutfit"
      :character-name="character.name"
      :outfit="selectedOutfit"
      @close="isUploadOpen = false"
      @uploaded="loadImages"
    />
    <OutfitCreateModal
      v-model:open="isCreateOpen"
      v-model:name="newOutfitName"
      v-model:folder="newOutfitFolder"
      :character-name="character.name"
      :is-creating="isCreating"
      @create="createOutfit"
    />
    <ConfirmDialog
      v-model="isConfirmOpen"
      :title="confirmTitle"
      :message="confirmMessage"
      @confirm="answerConfirm(true)"
    />
    <ImagePreviewDialog v-model="previewingImage" />
  </Dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Icon } from '@iconify/vue'
import EmptyState from '~/components/common/ImageEmptyState.vue'
import ConfirmDialog from '~/components/molecules/dialogs/ConfirmDialog.vue'
import ImageListToolbar from '~/components/molecules/page-image/ImageListToolbar.vue'
import ImagePreviewDialog from '~/components/molecules/page-image/ImagePreviewDialog.vue'
import OutfitImageCard from '~/components/molecules/page-image/OutfitImageCard.vue'
import OutfitTabs from '~/components/molecules/page-image/OutfitTabs.vue'
import ToolbarButton from '~/components/molecules/page-image/ToolbarButton.vue'
import ExpressionUploadModal from '~/components/organisms/page-image/ExpressionUploadModal.vue'
import OutfitCreateModal from '~/components/organisms/page-image/OutfitCreateModal.vue'
import OutfitEditModal from '~/components/organisms/page-image/OutfitEditModal.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { useCharacterImages } from '~/composables/useCharacterImages'
import { useConfirmDialog } from '~/composables/useConfirmDialog'
import { useOutfitImages } from '~/composables/useOutfitImages'
import { useOutfits } from '~/composables/useOutfits'
import type { CharacterImageRecord, CharacterOutfitRecord, CharacterRecord } from '~/types/database'

const props = defineProps<{ character: CharacterRecord }>()
const emit = defineEmits<{ close: [] }>()

const manager = useCharacterImages()
const { error } = manager
const { isConfirmOpen, confirmTitle, confirmMessage, showConfirm, answerConfirm } = useConfirmDialog()
const { outfits, selectedOutfit, selectedOutfitId, loadOutfits, confirmDeleteOutfit, isCreateOpen, isCreating, newOutfitName, newOutfitFolder, createOutfit } = useOutfits(
  () => props.character.id,
  manager,
  showConfirm
)
const { images, loadImages, confirmDeleteImage, confirmDeleteSelected, selectedIds, toggleSelection, selectAll, clearSelection } = useOutfitImages(selectedOutfit, manager, showConfirm)

const editingOutfit = ref<CharacterOutfitRecord | null>(null)
const isUploadOpen = ref(false)
const previewingImage = ref<CharacterImageRecord | null>(null)
</script>
