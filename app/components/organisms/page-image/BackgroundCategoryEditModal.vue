<template>
  <RecordEditModal
    v-if="category"
    label="カテゴリー"
    :record="category"
    :is-saving="isLoading"
    stacked
    @save="save"
    @close="category = null"
  />
</template>

<script setup lang="ts">
import RecordEditModal from '~/components/organisms/page-image/RecordEditModal.vue'
import { useBackgroundImages } from '~/composables/useBackgroundImages'
import type { EditableRecord } from '~/composables/useRecordForm'
import type { BackgroundCategoryRecord } from '~/types/database'

/** 編集中のカテゴリー。null なら閉じる */
const category = defineModel<BackgroundCategoryRecord | null>({ required: true })
const emit = defineEmits<{ updated: [] }>()

const { updateCategory, isLoading } = useBackgroundImages()

const save = async (updates: EditableRecord) => {
  if (!category.value || !(await updateCategory(category.value.id, updates))) return
  category.value = null
  emit('updated')
}
</script>
