<template>
  <Button
    variant="outline"
    class="h-20 flex-col gap-2 px-2"
    :aria-label="`${label}: ${description}`"
  >
    <component
      :is="icon"
      class="h-5 w-5"
    />
    <span class="text-xs font-medium">{{ label }}</span>
    <span class="text-muted-foreground text-[10px]">
      {{ description }}
    </span>
  </Button>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import { Button } from '~/components/ui/button'

/** disabled と @click は Button にそのまま渡る */
defineProps<{
  icon: Component
  label: string
  description: string
}>()
</script>
