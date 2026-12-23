<template>
  <div class="border-border bg-card text-card-foreground my-3 rounded-lg border p-6 shadow-sm md:px-6 md:pt-6">
    <h1 class="text-foreground mb-4 text-xl font-bold md:text-2xl">チャット履歴</h1>

    <div class="mb-4 space-y-2">
      <div class="flex flex-col gap-2 md:flex-row md:items-center">
        <HistorySearch />
        <SortSelect />
        <div class="flex gap-2 md:w-full md:justify-end">
          <Button
            variant="outline"
            size="sm"
            class="h-10 flex-1 md:h-8 md:flex-none"
            @click="isImportDialogOpen = true"
          >
            <Icon icon="material-symbols:upload" />
            インポート
          </Button>
          <Button
            size="sm"
            class="h-10 flex-1 md:h-8 md:flex-none"
            @click="createNewChat"
          >
            <Icon icon="gridicons:add" />
            新規チャット
          </Button>
        </div>
      </div>

      <div class="flex flex-col gap-2 md:flex-row">
        <HistoryFilters />

        <div class="flex w-full items-center justify-end gap-2">
          <Button
            :variant="batchMode ? 'destructive' : 'outline'"
            size="sm"
            @click="toggleBatchMode"
          >
            複数選択
          </Button>

          <div
            v-if="stats"
            class="text-muted-foreground text-sm"
          >
            全 {{ stats.totalChats }} チャット・{{ stats.totalMessages }} メッセージ
          </div>
        </div>
      </div>
    </div>

    <BatchControls
      v-if="batchMode"
      class="mt-4"
    />
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import BatchControls from '~/components/molecules/page-history/BatchControls.vue'
import HistoryFilters from '~/components/molecules/page-history/HistoryFilters.vue'
import HistorySearch from '~/components/molecules/page-history/HistorySearch.vue'
import SortSelect from '~/components/molecules/page-history/SortSelect.vue'
import { Button } from '~/components/ui/button'
import { useHistory } from '~/composables/useHistoryManagement'

const { batchMode, stats, isImportDialogOpen, createNewChat, toggleBatchMode } = useHistory()
</script>
