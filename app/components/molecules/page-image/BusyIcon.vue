<template>
  <Icon
    :icon="isBusy ? 'material-symbols:loading' : icon"
    class="mr-2 h-4 w-4"
    :class="{ 'animate-spin': isBusy }"
  />
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'

defineProps<{
  icon: string
  isBusy: boolean
}>()
</script>
