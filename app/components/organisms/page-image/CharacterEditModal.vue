<template>
  <RecordEditModal
    v-if="character"
    label="キャラクター"
    :record="character"
    :is-saving="isLoading"
    @save="save"
    @close="character = null"
  />
</template>

<script setup lang="ts">
import RecordEditModal from '~/components/organisms/page-image/RecordEditModal.vue'
import { useCharacterImages } from '~/composables/useCharacterImages'
import type { EditableRecord } from '~/composables/useRecordForm'
import type { CharacterRecord } from '~/types/database'

/** 編集中のキャラクター。null なら閉じる */
const character = defineModel<CharacterRecord | null>({ required: true })
const emit = defineEmits<{ updated: [] }>()

const { updateCharacter, isLoading } = useCharacterImages()

const save = async (updates: EditableRecord) => {
  if (!character.value || !(await updateCharacter(character.value.id, updates))) return
  character.value = null
  emit('updated')
}
</script>
