<template>
  <div class="flex items-center pt-2">
    <Button
      v-for="option in FILTERS"
      :key="option.label"
      :variant="showArchived === option.value ? 'default' : 'outline'"
      size="sm"
      class="rounded-none border-r-0 first:rounded-l-md last:rounded-r-md last:border-r"
      @click="showArchived = option.value"
    >
      {{ option.label }}
    </Button>
  </div>
</template>

<script setup lang="ts">
import { Button } from '~/components/ui/button'
import { useHistory } from '~/composables/useHistoryManagement'

const FILTERS = [
  { label: 'アクティブ', value: false },
  { label: 'アーカイブ', value: true },
  { label: '全て', value: null },
]

const { showArchived } = useHistory()
</script>
