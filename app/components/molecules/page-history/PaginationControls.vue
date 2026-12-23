<template>
  <div class="flex items-center justify-center gap-2">
    <Button
      :disabled="currentPage === 1"
      variant="ghost"
      size="sm"
      @click="currentPage--"
    >
      前へ
    </Button>

    <span class="text-muted-foreground px-4 py-2 text-sm"> {{ currentPage }} / {{ totalPages }} ページ </span>

    <Button
      :disabled="currentPage === totalPages"
      variant="ghost"
      size="sm"
      @click="currentPage++"
    >
      次へ
    </Button>
  </div>
</template>

<script setup lang="ts">
import { Button } from '~/components/ui/button'
import { useHistory } from '~/composables/useHistoryManagement'

const { currentPage, totalPages } = useHistory()
</script>
