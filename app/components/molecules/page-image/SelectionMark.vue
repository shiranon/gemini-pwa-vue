<template>
  <div
    class="border-border bg-background flex h-5 w-5 items-center justify-center rounded border"
    :class="{ 'bg-primary border-primary': selected }"
  >
    <Icon
      v-if="selected"
      icon="material-symbols:check"
      class="text-primary-foreground h-3 w-3"
    />
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'

defineProps<{ selected: boolean }>()
</script>
