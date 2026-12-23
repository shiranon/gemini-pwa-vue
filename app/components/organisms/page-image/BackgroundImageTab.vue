<template>
  <TabsContent value="backgrounds">
    <LoadState
      :is-loading="isLoading"
      :error="error"
    >
      <div class="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <!-- カテゴリー追加カード -->
        <div
          class="border-border bg-card hover:bg-muted/50 cursor-pointer rounded-xl border border-dashed p-2 transition-all duration-200 hover:shadow-md"
          @click="isCreateOpen = true"
        >
          <div class="flex flex-col items-center justify-center text-center">
            <div class="border-border bg-muted/50 mb-4 flex aspect-square w-full items-center justify-center rounded-2xl border border-dashed">
              <Icon
                icon="material-symbols:add-photo-alternate"
                class="text-muted-foreground h-12 w-12 sm:h-16 sm:w-16"
              />
            </div>
            <h3 class="mb-2 text-lg font-semibold">カテゴリーを追加</h3>
            <p class="text-muted-foreground text-sm">背景画像のカテゴリーを追加できます</p>
          </div>
        </div>

        <BackgroundCategoryCard
          v-for="category in categories"
          :key="category.id"
          :category="category"
          @select="openedCategory = category"
          @edit="editingCategory = category"
          @delete="confirmDelete(category)"
        />
      </div>
    </LoadState>
  </TabsContent>

  <BackgroundCategoryCreateModal
    v-model:open="isCreateOpen"
    @created="loadCategories"
  />
  <BackgroundCategoryEditModal
    v-model="editingCategory"
    @updated="loadCategories"
  />
  <BackgroundImageListModal
    v-if="openedCategory"
    :category="openedCategory"
    @close="openedCategory = null"
    @updated="loadCategories"
  />
  <ConfirmDialog
    v-model="isConfirmOpen"
    :title="confirmTitle"
    :message="confirmMessage"
    @confirm="answerConfirm(true)"
  />
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Icon } from '@iconify/vue'
import ConfirmDialog from '~/components/molecules/dialogs/ConfirmDialog.vue'
import LoadState from '~/components/molecules/page-image/LoadState.vue'
import BackgroundCategoryCard from '~/components/organisms/page-image/BackgroundCategoryCard.vue'
import BackgroundCategoryCreateModal from '~/components/organisms/page-image/BackgroundCategoryCreateModal.vue'
import BackgroundCategoryEditModal from '~/components/organisms/page-image/BackgroundCategoryEditModal.vue'
import BackgroundImageListModal from '~/components/organisms/page-image/BackgroundImageListModal.vue'
import { TabsContent } from '~/components/ui/tabs'
import { useBackgroundImages } from '~/composables/useBackgroundImages'
import { useConfirmDialog } from '~/composables/useConfirmDialog'
import type { BackgroundCategoryRecord } from '~/types/database'

const { getCategories, deleteCategory, isLoading, error } = useBackgroundImages()
const { isConfirmOpen, confirmTitle, confirmMessage, showConfirm, answerConfirm } = useConfirmDialog()

const categories = ref<BackgroundCategoryRecord[]>([])
const isCreateOpen = ref(false)
const editingCategory = ref<BackgroundCategoryRecord | null>(null)
/** 画像の一覧を開いているカテゴリー */
const openedCategory = ref<BackgroundCategoryRecord | null>(null)

const loadCategories = async () => {
  categories.value = await getCategories()
}

const confirmDelete = async (category: BackgroundCategoryRecord) => {
  const confirmed = await showConfirm(`「${category.name}」を削除しますか？関連する画像もすべて削除されます。`, 'カテゴリーの削除')
  if (!confirmed) return

  if (await deleteCategory(category.id)) {
    // 再読み込みせず一覧から除く。削除済みの画像を読みに行かせないため
    categories.value = categories.value.filter(({ id }) => id !== category.id)
  } else {
    await showConfirm('カテゴリーの削除に失敗しました。もう一度お試しください。', '削除エラー')
  }
}

onMounted(loadCategories)
</script>
