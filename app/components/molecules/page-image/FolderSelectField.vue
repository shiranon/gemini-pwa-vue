<template>
  <div class="space-y-2">
    <label class="text-sm font-medium">画像を一括登録（オプション）</label>
    <div class="flex gap-2">
      <slot name="buttons" />
      <Button
        v-if="hasSelection"
        type="button"
        variant="ghost"
        size="sm"
        :disabled="disabled"
        @click="emit('clear')"
      >
        <Icon
          icon="material-symbols:close"
          class="h-4 w-4"
        />
      </Button>
    </div>
    <div
      v-if="hasSelection"
      class="bg-muted rounded-md p-3 text-sm"
    >
      <slot />
    </div>
    <div
      v-if="!isSupported"
      class="text-muted-foreground text-xs"
    >
      このブラウザはフォルダ選択をサポートしていません
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'

defineProps<{
  isSupported: boolean
  hasSelection: boolean
  disabled: boolean
}>()

const emit = defineEmits<{ clear: [] }>()
</script>
