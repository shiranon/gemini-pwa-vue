<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="mx-4 max-w-md">
      <DialogHeader>
        <DialogTitle>新しいカテゴリーを作成</DialogTitle>
        <DialogDescription>背景画像のカテゴリー情報を入力してください</DialogDescription>
      </DialogHeader>

      <form
        class="space-y-4"
        @submit.prevent="submit"
      >
        <NameDescriptionFields
          v-model:name="name"
          v-model:description="description"
          label="カテゴリー"
          name-hint="（例: 屋外、屋内、戦闘）"
          :disabled="isCreating"
        />

        <FolderSelectField
          :is-supported="isSupported"
          :has-selection="images.length > 0"
          :disabled="isCreating"
          @clear="images = []"
        >
          <template #buttons>
            <FolderSelectButton
              :disabled="isCreating || !isSupported"
              @click="selectFolder"
            >
              フォルダを選択
            </FolderSelectButton>
          </template>

          <div class="font-medium">選択された画像:</div>
          <div class="text-muted-foreground text-xs">{{ images.length }}枚の画像</div>
        </FolderSelectField>

        <div
          v-if="errorMessage"
          class="text-destructive text-sm"
        >
          {{ errorMessage }}
        </div>

        <FormButtons
          :is-busy="isCreating"
          :disabled="!name.trim()"
          @cancel="isOpen = false"
        >
          作成
        </FormButtons>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import FolderSelectButton from '~/components/molecules/page-image/FolderSelectButton.vue'
import FolderSelectField from '~/components/molecules/page-image/FolderSelectField.vue'
import FormButtons from '~/components/molecules/page-image/FormButtons.vue'
import NameDescriptionFields from '~/components/molecules/page-image/NameDescriptionFields.vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { useBackgroundImages } from '~/composables/useBackgroundImages'
import { useFolderUpload } from '~/composables/useFolderUpload'
import { useFunctionCalling } from '~/composables/useFunctionCalling'
import { logger } from '~/lib/logger'

const isOpen = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ created: [] }>()

const { createCategory, bulkUploadImages } = useBackgroundImages()
const { isSupported, selectImageFolder } = useFolderUpload()
const { refreshManageBackgroundDeclaration } = useFunctionCalling()

const name = ref('')
const description = ref('')
const images = ref<File[]>([])
const isCreating = ref(false)
const errorMessage = ref('')

const selectFolder = async () => {
  try {
    const folder = await selectImageFolder()
    if (!folder) return
    name.value = folder.folderName
    images.value = folder.images
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'フォルダの選択に失敗しました'
  }
}

const uploadImages = async (categoryId: string) => {
  const result = await bulkUploadImages(categoryId, images.value)
  if (result.failed > 0) logger.warn('一部の画像を登録できませんでした', { component: 'BackgroundCategoryCreateModal' }, result.errors)
  // 失敗は useFunctionCalling が記録する。画像は保存済みなので続行する
  if (result.success > 0) await refreshManageBackgroundDeclaration().catch(() => {})
}

const submit = async () => {
  isCreating.value = true
  errorMessage.value = ''
  try {
    const category = await createCategory(name.value.trim(), description.value.trim() || undefined)
    if (!category) {
      errorMessage.value = 'カテゴリーの作成に失敗しました'
      return
    }
    if (images.value.length > 0) await uploadImages(category.id)
    emit('created')
    isOpen.value = false
  } finally {
    isCreating.value = false
  }
}

watch(isOpen, (open) => {
  if (!open) return
  name.value = ''
  description.value = ''
  images.value = []
  errorMessage.value = ''
})
</script>
