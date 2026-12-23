<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="mx-4 max-w-md">
      <DialogHeader>
        <DialogTitle>新しい衣装を作成</DialogTitle>
        <DialogDescription>{{ characterName }}の新しい衣装を作成します</DialogDescription>
      </DialogHeader>

      <form
        class="space-y-4"
        @submit.prevent="emit('create')"
      >
        <div>
          <label class="text-sm font-medium">衣装名</label>
          <Input
            v-model="name"
            placeholder="衣装名を入力"
            class="mt-1"
            :disabled="isCreating"
          />
        </div>

        <FolderSelectField
          :is-supported="isSupported"
          :has-selection="folder !== null"
          :disabled="isCreating"
          @clear="folder = null"
        >
          <template #buttons>
            <FolderSelectButton
              :disabled="isCreating || !isSupported"
              @click="selectFolder"
            >
              フォルダを選択
            </FolderSelectButton>
          </template>

          <template v-if="folder">
            <div class="font-medium">選択されたフォルダ:</div>
            <div class="text-muted-foreground">{{ folder.folderName }}</div>
            <div class="mt-1 text-xs">{{ folder.images.length }}枚の画像</div>
          </template>
        </FolderSelectField>

        <FormButtons
          icon="material-symbols:add"
          :is-busy="isCreating"
          :disabled="!name.trim()"
          @cancel="isOpen = false"
        >
          {{ folder ? '作成して画像を登録' : '作成' }}
        </FormButtons>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import FolderSelectButton from '~/components/molecules/page-image/FolderSelectButton.vue'
import FolderSelectField from '~/components/molecules/page-image/FolderSelectField.vue'
import FormButtons from '~/components/molecules/page-image/FormButtons.vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { useFolderUpload } from '~/composables/useFolderUpload'
import type { ImageFolder } from '~/lib/imageFolder'

defineProps<{
  characterName: string
  isCreating: boolean
}>()

const emit = defineEmits<{ create: [] }>()

const isOpen = defineModel<boolean>('open', { required: true })
const name = defineModel<string>('name', { required: true })
const folder = defineModel<ImageFolder | null>('folder', { required: true })

const { isSupported, selectImageFolder } = useFolderUpload()

const selectFolder = async () => {
  const selected = await selectImageFolder().catch(() => null)
  if (!selected) return
  folder.value = selected
  if (!name.value.trim()) name.value = selected.folderName
}
</script>
