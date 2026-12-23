<template>
  <div class="mb-2 space-y-2">
    <Textarea
      ref="textarea"
      v-bind="$attrs"
      v-model="content"
      class="min-h-[100px] resize-y"
      placeholder="メッセージを編集..."
      @keydown.ctrl.enter="emit('save')"
      @keydown.esc="emit('cancel')"
    />
    <div class="flex gap-2">
      <Button
        size="sm"
        @click="emit('save')"
      >
        <Icon
          icon="material-symbols:check"
          class="mr-1 h-3 w-3"
        />
        保存
      </Button>
      <Button
        variant="outline"
        size="sm"
        @click="emit('cancel')"
      >
        <Icon
          icon="material-symbols:close"
          class="mr-1 h-3 w-3"
        />
        キャンセル
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { onMounted, useTemplateRef } from 'vue'
import { Button } from '~/components/ui/button'
import { Textarea } from '~/components/ui/textarea'

defineOptions({ inheritAttrs: false })

const content = defineModel<string>({ required: true })
const emit = defineEmits<{ save: []; cancel: [] }>()

const textarea = useTemplateRef<InstanceType<typeof Textarea>>('textarea')

onMounted(() => {
  const element: unknown = textarea.value?.$el
  if (element instanceof HTMLElement) element.focus()
})
</script>
