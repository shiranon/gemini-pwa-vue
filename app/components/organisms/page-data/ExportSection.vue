<template>
  <div class="border-border bg-card text-card-foreground rounded-xl border p-4 shadow-sm md:p-6">
    <div class="mb-6">
      <h2 class="text-foreground mb-2 text-xl font-semibold">データエクスポート・バックアップ</h2>
      <p class="text-muted-foreground text-sm">チャット履歴と設定をファイルに保存します</p>
    </div>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <ExportCard
        title="完全バックアップ"
        subtitle="全データ（チャット・設定）"
        :icon="Download"
      >
        <StatsList v-if="stats" />
        <Button
          class="w-full"
          :disabled="!canExport"
          @click="exportFullBackup"
        >
          <Download />
          完全バックアップをダウンロード
        </Button>
      </ExportCard>

      <ExportCard
        title="チャットデータのみ"
        subtitle="会話履歴のみ"
        :icon="MessageSquare"
      >
        <p class="text-muted-foreground mb-4 text-sm">チャット履歴とメッセージを標準的なJSON形式でエクスポートします。設定は含まれません。</p>
        <Button
          variant="outline"
          class="bg-muted hover:bg-muted/80 w-full"
          :disabled="!canExport"
          @click="exportChatsOnly"
        >
          <FileText />
          チャットデータをダウンロード
        </Button>
      </ExportCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Download, FileText, MessageSquare } from 'lucide-vue-next'
import ExportCard from '~/components/molecules/page-data/ExportCard.vue'
import StatsList from '~/components/molecules/page-data/StatsList.vue'
import { Button } from '~/components/ui/button'
import { useDataPage } from '~/composables/useDataManagement'

const { stats, loading, exportFullBackup, exportChatsOnly } = useDataPage()

const canExport = computed(() => !loading.value && (stats.value?.totalChats ?? 0) > 0)
</script>
