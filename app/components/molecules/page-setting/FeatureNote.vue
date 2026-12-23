<template>
  <div class="border-primary/40 bg-primary/10 text-foreground rounded-md border p-3 text-sm md:col-span-2">
    <div class="text-primary flex items-center gap-2">
      <Icon
        :icon="icon"
        class="h-4 w-4"
      />
      <span class="font-medium">{{ title }}</span>
    </div>
    <p class="text-muted-foreground mt-1"><slot /></p>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'

defineProps<{
  icon: string
  title: string
}>()
</script>
