<template>
  <div class="relative">
    <Input
      v-model="searchQuery"
      type="search"
      placeholder="チャットを検索..."
      class="w-full pr-10 md:w-64"
    />
    <Icon
      icon="material-symbols:search"
      class="text-muted-foreground absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2"
    />
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Input } from '~/components/ui/input'
import { useHistory } from '~/composables/useHistoryManagement'

const { searchQuery } = useHistory()
</script>
