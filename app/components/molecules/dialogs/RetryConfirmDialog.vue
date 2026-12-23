<template>
  <Dialog v-model:open="isOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>メッセージの再送信</DialogTitle>
        <DialogDescription>選択したメッセージ以降の{{ deletedCount }}件のメッセージが削除され、やり直しされます。</DialogDescription>
      </DialogHeader>

      <div class="py-4">
        <div class="bg-muted rounded-lg p-3 text-sm">
          <p class="text-muted-foreground mb-2">
            <strong>影響範囲:</strong>
          </p>
          <ul class="text-muted-foreground space-y-1 text-xs">
            <li>• 選択したメッセージ: "{{ excerpt }}"</li>
            <li>• 削除されるメッセージ数: {{ deletedCount }}件</li>
            <li>• 再送信するメッセージ: "{{ excerpt }}"</li>
          </ul>
        </div>
        <p class="text-destructive mt-3 text-xs">⚠️ この操作は取り消すことができません</p>
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          @click="isOpen = false"
        >
          キャンセル
        </Button>
        <Button
          variant="destructive"
          @click="confirm"
        >
          実行する
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'

const EXCERPT_LENGTH = 50

const isOpen = defineModel<boolean>({ required: true })
const props = defineProps<{ content: string; deletedCount: number }>()
const emit = defineEmits<{ confirm: [] }>()

const excerpt = computed(() => {
  const content = props.content.trim()
  return content.length > EXCERPT_LENGTH ? `${content.slice(0, EXCERPT_LENGTH)}...` : content
})

const confirm = () => {
  emit('confirm')
  isOpen.value = false
}
</script>
