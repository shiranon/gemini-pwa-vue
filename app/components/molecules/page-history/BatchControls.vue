<template>
  <div class="border-primary/30 bg-primary/10 flex items-center justify-between rounded-lg border p-4">
    <div class="flex items-center gap-2">
      <Checkbox
        :model-value="isAllSelected"
        @update:model-value="$event === true ? selectAll() : clearSelection()"
      />
      <label class="text-foreground text-sm"> 全て選択 ({{ selectedIds.size }} / {{ visibleChats.length }} 選択中) </label>
    </div>

    <div class="flex items-center gap-2">
      <Button
        :disabled="selectedIds.size === 0"
        size="sm"
        @click="batchExport"
      >
        エクスポート
      </Button>

      <Button
        :disabled="selectedIds.size === 0"
        variant="secondary"
        size="sm"
        @click="batchArchive"
      >
        アーカイブ
      </Button>

      <Button
        :disabled="selectedIds.size === 0"
        variant="destructive"
        size="sm"
        @click="batchDelete"
      >
        削除
      </Button>

      <Button
        variant="ghost"
        size="sm"
        @click="toggleBatchMode"
      >
        キャンセル
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import { useHistory } from '~/composables/useHistoryManagement'

const { visibleChats, selectedIds, isAllSelected, selectAll, clearSelection, toggleBatchMode, batchExport, batchArchive, batchDelete } = useHistory()
</script>
