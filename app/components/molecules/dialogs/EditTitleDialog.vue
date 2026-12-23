<template>
  <Dialog v-model:open="isOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>タイトルを編集</DialogTitle>
        <DialogDescription> チャットの新しいタイトルを入力してください。 </DialogDescription>
      </DialogHeader>

      <div class="py-4">
        <Input
          v-model="title"
          placeholder="新しいタイトル"
          @keydown.enter="handleSave"
        />
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          @click="isOpen = false"
        >
          キャンセル
        </Button>
        <Button
          :disabled="!title.trim()"
          @click="handleSave"
        >
          保存
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'

const isOpen = defineModel<boolean>({ default: false })
const { initialTitle = '' } = defineProps<{ initialTitle?: string }>()
const emit = defineEmits<{ save: [title: string] }>()

const title = ref('')

watch(isOpen, () => {
  title.value = initialTitle
})

const handleSave = () => {
  const newTitle = title.value.trim()
  if (!newTitle) return
  emit('save', newTitle)
  isOpen.value = false
}
</script>
