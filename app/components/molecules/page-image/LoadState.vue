<template>
  <div
    v-if="isLoading"
    class="flex justify-center py-8"
  >
    <Icon
      icon="material-symbols:loading"
      class="h-8 w-8 animate-spin"
    />
  </div>
  <div
    v-else-if="error"
    class="text-destructive py-8 text-center"
  >
    {{ error }}
  </div>
  <slot v-else />
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'

defineProps<{
  isLoading: boolean
  error: string | null
}>()
</script>
