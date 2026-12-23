<template>
  <input
    ref="fileInput"
    type="file"
    accept="image/*"
    :multiple="multiple"
    class="hidden"
    @change="emitFiles"
  />
  <Button
    type="button"
    variant="outline"
    :disabled="disabled"
    class="w-full"
    @click="fileInput?.click()"
  >
    <Icon
      icon="material-symbols:upload"
      class="mr-2 h-4 w-4"
    />
    <slot />
  </Button>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'

defineProps<{
  multiple?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{ select: [files: File[]] }>()

const fileInput = useTemplateRef('fileInput')

const emitFiles = () => {
  if (!fileInput.value) return
  emit('select', [...(fileInput.value.files ?? [])])
  // 同じファイルを選び直せるようにする
  fileInput.value.value = ''
}
</script>
