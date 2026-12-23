<template>
  <Button
    type="button"
    variant="outline"
    class="flex-1"
  >
    <Icon
      :icon="icon"
      class="mr-2 h-4 w-4"
    />
    <slot />
  </Button>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'

withDefaults(defineProps<{ icon?: string }>(), { icon: 'material-symbols:folder-open' })
</script>
