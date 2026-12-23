<template>
  <Button
    variant="ghost"
    size="sm"
  >
    <Icon
      :icon="icon"
      class="h-4 w-4"
    />
    <!-- 狭い画面ではアイコンだけにする -->
    <span class="hidden sm:inline"><slot /></span>
  </Button>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'

defineProps<{ icon: string }>()
</script>
