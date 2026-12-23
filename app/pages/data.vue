<template>
  <div class="mx-auto w-full max-w-5xl flex-1 items-center justify-between px-4">
    <div class="bg-card text-card-foreground mb-6 rounded-lg p-4 shadow-sm md:p-6">
      <div class="flex items-center justify-between">
        <h1 class="text-foreground text-2xl font-bold">データ管理</h1>
        <div class="text-muted-foreground text-sm">データのインポート・エクスポート・バックアップ</div>
      </div>
    </div>

    <div class="mt-6 flex flex-col gap-8">
      <ExportSection />
      <ImageExportSection />
      <ImportSection />
      <DangerSection />

      <ImportResultDisplay
        v-if="importResult"
        :result="importResult"
        @close="importResult = null"
      />
    </div>

    <AlertDialog
      v-model="dialogs.alert.isOpen"
      :title="dialogs.alert.title"
      :message="dialogs.alert.message"
    />

    <ConfirmDialog
      v-model="dialogs.confirmation.isOpen"
      v-bind="dialogs.confirmation.options"
      @confirm="dialogs.confirmation.isConfirmed = true"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import AlertDialog from '~/components/molecules/dialogs/AlertDialog.vue'
import ConfirmDialog from '~/components/molecules/dialogs/ConfirmDialog.vue'
import ImportResultDisplay from '~/components/molecules/page-data/ImportResult.vue'
import DangerSection from '~/components/organisms/page-data/DangerSection.vue'
import ExportSection from '~/components/organisms/page-data/ExportSection.vue'
import ImageExportSection from '~/components/organisms/page-data/ImageExportSection.vue'
import ImportSection from '~/components/organisms/page-data/ImportSection.vue'
import { provideDataPage } from '~/composables/useDataManagement'

const { dialogs, importResult, initialize } = provideDataPage()

onMounted(initialize)
</script>
