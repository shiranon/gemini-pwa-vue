<template>
  <RecordEditModal
    v-if="outfit"
    label="衣装"
    :record="outfit"
    :is-saving="isLoading"
    @save="save"
    @close="outfit = null"
  />
</template>

<script setup lang="ts">
import RecordEditModal from '~/components/organisms/page-image/RecordEditModal.vue'
import { useCharacterImages } from '~/composables/useCharacterImages'
import type { EditableRecord } from '~/composables/useRecordForm'
import type { CharacterOutfitRecord } from '~/types/database'

/** 編集中の衣装。null なら閉じる */
const outfit = defineModel<CharacterOutfitRecord | null>({ required: true })
const emit = defineEmits<{ updated: [] }>()

const { updateOutfit, isLoading } = useCharacterImages()

const save = async (updates: EditableRecord) => {
  if (!outfit.value || !(await updateOutfit(outfit.value.id, updates))) return
  outfit.value = null
  emit('updated')
}
</script>
