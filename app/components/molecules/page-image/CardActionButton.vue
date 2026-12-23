<template>
  <Button
    variant="ghost"
    size="sm"
    class="bg-background/80 hover:bg-background h-8 w-8 p-0"
  >
    <Icon
      :icon="icon"
      class="h-4 w-4"
    />
  </Button>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'

defineProps<{ icon: string }>()
</script>
