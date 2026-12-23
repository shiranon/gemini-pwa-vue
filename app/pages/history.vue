<template>
  <div class="mx-auto w-full max-w-5xl flex-1 items-center justify-between px-4">
    <HistoryHeader />
    <HistoryContent />

    <EditTitleDialog
      v-model="isEditDialogOpen"
      :initial-title="editingChat?.title"
      @save="renameChat"
    />

    <ConfirmDialog
      v-model="dialogs.confirmation.isOpen"
      v-bind="dialogs.confirmation.options"
      @confirm="dialogs.confirmation.isConfirmed = true"
    />

    <AlertDialog
      v-model="dialogs.alert.isOpen"
      :title="dialogs.alert.title"
      :message="dialogs.alert.message"
    />

    <ImportDialog
      v-model="isImportDialogOpen"
      @import="importChats"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import AlertDialog from '~/components/molecules/dialogs/AlertDialog.vue'
import ConfirmDialog from '~/components/molecules/dialogs/ConfirmDialog.vue'
import EditTitleDialog from '~/components/molecules/dialogs/EditTitleDialog.vue'
import ImportDialog from '~/components/molecules/dialogs/ImportDialog.vue'
import HistoryContent from '~/components/organisms/page-history/HistoryContent.vue'
import HistoryHeader from '~/components/organisms/page-history/HistoryHeader.vue'
import { provideHistory } from '~/composables/useHistoryManagement'

const { dialogs, editingChat, isImportDialogOpen, renameChat, importChats, loadChats } = provideHistory()

const isEditDialogOpen = computed({
  get: () => editingChat.value !== null,
  set: (isOpen) => {
    if (!isOpen) editingChat.value = null
  },
})

onMounted(loadChats)
</script>
