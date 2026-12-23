<template>
  <div class="bg-card text-card-foreground rounded-xl p-4 shadow-sm md:p-6">
    <div class="mb-6">
      <h2 class="text-foreground mb-2 text-xl font-semibold">データインポート・復元</h2>
      <p class="text-muted-foreground text-sm">バックアップファイルからデータを復元します</p>
    </div>

    <div class="space-y-4">
      <ImportOptions />
      <DropZone @file-selected="importFile" />
    </div>
  </div>
</template>

<script setup lang="ts">
import DropZone from '~/components/molecules/page-data/DropZone.vue'
import ImportOptions from '~/components/molecules/page-data/ImportOptions.vue'
import { useDataPage } from '~/composables/useDataManagement'

const { importFile } = useDataPage()
</script>
