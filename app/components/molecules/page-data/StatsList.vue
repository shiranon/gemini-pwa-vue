<template>
  <div class="border-border bg-card text-card-foreground mb-4 space-y-2 rounded-md border p-3">
    <div
      v-for="item in items"
      :key="item.label"
      class="flex items-center justify-between text-xs"
    >
      <span class="text-muted-foreground">{{ item.label }}:</span>
      <span class="text-foreground font-medium">{{ item.value }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDataPage } from '~/composables/useDataManagement'

const { stats, databaseSize } = useDataPage()

const items = computed(() => [
  { label: 'チャット数', value: `${stats.value?.totalChats ?? 0}件` },
  { label: 'メッセージ数', value: `${stats.value?.totalMessages ?? 0}件` },
  { label: 'データサイズ', value: databaseSize.value },
])
</script>
