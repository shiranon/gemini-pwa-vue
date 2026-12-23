<template>
  <Dialog
    default-open
    @update:open="emit('close')"
  >
    <DialogContent
      class="max-w-md"
      :class="{ 'mx-4': stacked }"
    >
      <DialogHeader>
        <DialogTitle>{{ label }}を編集</DialogTitle>
      </DialogHeader>

      <form
        class="space-y-4"
        @submit.prevent="submit"
      >
        <NameDescriptionFields
          v-model:name="name"
          v-model:description="description"
          :label="label"
          :disabled="isSaving"
        />
        <FormButtons
          icon="material-symbols:save"
          :is-busy="isSaving"
          :disabled="!updates"
          :inline="!stacked"
          @cancel="emit('close')"
        >
          保存
        </FormButtons>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import FormButtons from '~/components/molecules/page-image/FormButtons.vue'
import NameDescriptionFields from '~/components/molecules/page-image/NameDescriptionFields.vue'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { useRecordForm, type EditableRecord } from '~/composables/useRecordForm'

const props = defineProps<{
  /** 「キャラクター」など、編集する対象の呼び名 */
  label: string
  record: EditableRecord
  isSaving: boolean
  /** 狭い画面ではボタンを縦に積む */
  stacked?: boolean
}>()

const emit = defineEmits<{
  close: []
  save: [updates: EditableRecord]
}>()

const { name, description, updates } = useRecordForm(() => props.record)

const submit = () => {
  if (updates.value && !props.isSaving) emit('save', updates.value)
}
</script>
