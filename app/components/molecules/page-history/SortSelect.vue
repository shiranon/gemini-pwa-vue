<template>
  <Select
    :model-value="sortOrder"
    @update:model-value="changeSortOrder"
  >
    <SelectTrigger class="w-[180px]">
      <SelectValue placeholder="ソート順を選択" />
    </SelectTrigger>
    <SelectContent>
      <SelectItem
        v-for="option in SORT_OPTIONS"
        :key="option.value"
        :value="option.value"
      >
        {{ option.label }}
      </SelectItem>
    </SelectContent>
  </Select>
</template>

<script setup lang="ts">
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { useHistory } from '~/composables/useHistoryManagement'
import type { HistorySortOrder } from '~/lib/history'

const SORT_OPTIONS: { label: string; value: HistorySortOrder }[] = [
  { label: '更新日時順', value: 'updatedAt' },
  { label: '作成日時順', value: 'createdAt' },
  { label: 'タイトル順', value: 'title' },
]

const { sortOrder } = useHistory()

const changeSortOrder = (value: unknown) => {
  const option = SORT_OPTIONS.find((candidate) => candidate.value === value)
  if (option) sortOrder.value = option.value
}
</script>
