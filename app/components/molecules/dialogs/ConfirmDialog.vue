<template>
  <Dialog v-model:open="isOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ title }}</DialogTitle>
        <DialogDescription>
          {{ description || message || 'この操作を実行しますか？' }}
        </DialogDescription>
      </DialogHeader>

      <div
        v-if="message && description"
        class="py-4"
      >
        <p class="text-muted-foreground text-sm">
          {{ message }}
        </p>
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          @click="handleCancel"
        >
          {{ cancelText }}
        </Button>
        <Button
          :variant="isDangerous ? 'destructive' : 'default'"
          @click="handleConfirm"
        >
          {{ confirmText }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Button } from '~/components/ui/button'

interface ConfirmDialogProps {
  title?: string
  description?: string
  message?: string
  confirmText?: string
  cancelText?: string
  isDangerous?: boolean
}

const isOpen = defineModel<boolean>({ default: false })
const { title = '確認', description = '', message = '', confirmText = 'OK', cancelText = 'キャンセル', isDangerous = false } = defineProps<ConfirmDialogProps>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()

const handleConfirm = () => {
  emit('confirm')
  isOpen.value = false
}

const handleCancel = () => {
  emit('cancel')
  isOpen.value = false
}
</script>
