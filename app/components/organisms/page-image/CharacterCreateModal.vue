<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="mx-4 max-w-md">
      <DialogHeader>
        <DialogTitle>新しいキャラクターを作成</DialogTitle>
        <DialogDescription>キャラクターの基本情報を入力してください</DialogDescription>
      </DialogHeader>

      <form
        class="space-y-4"
        @submit.prevent="submit"
      >
        <!-- 一括登録ではフォルダ名をキャラクター名にする -->
        <NameDescriptionFields
          v-if="!characterFolders"
          v-model:name="name"
          v-model:description="description"
          label="キャラクター"
          :disabled="isCreating"
        />

        <FolderSelectField
          :is-supported="isSupported"
          :has-selection="folder !== null || characterFolders !== null"
          :disabled="isCreating"
          @clear="clearFolders"
        >
          <template #buttons>
            <FolderSelectButton
              :disabled="isCreating || !isSupported || characterFolders !== null"
              @click="selectFolder"
            >
              フォルダを選択
            </FolderSelectButton>
            <FolderSelectButton
              icon="material-symbols:create-new-folder"
              :disabled="isCreating || !isSupported || folder !== null"
              @click="selectFolders"
            >
              一括登録
            </FolderSelectButton>
          </template>

          <template v-if="folder">
            <div class="font-medium">選択されたフォルダ:</div>
            <div class="text-muted-foreground">{{ folder.characterName }}</div>
            <div class="mt-1 text-xs">{{ folder.outfits.length }}個の衣装、{{ countImages(folder.outfits) }}枚の画像</div>
          </template>
          <template v-else-if="characterFolders">
            <div class="font-medium">一括登録プレビュー:</div>
            <div class="text-muted-foreground mt-1">{{ characterFolders.length }}キャラクター、{{ allOutfits.length }}個の衣装、{{ countImages(allOutfits) }}枚の画像</div>
            <div class="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs">
              <div
                v-for="{ characterName, outfits } in characterFolders"
                :key="characterName"
                class="text-muted-foreground"
              >
                {{ characterName }} ({{ outfits.length }}衣装、{{ countImages(outfits) }}画像)
              </div>
            </div>
          </template>
        </FolderSelectField>

        <!-- アップロード進捗 -->
        <div
          v-if="isCreating && progress.total > 0"
          class="space-y-2"
        >
          <div class="text-sm font-medium">アップロード中... {{ progress.current }} / {{ progress.total }}</div>
          <div class="bg-muted h-2 w-full overflow-hidden rounded-full">
            <div
              class="bg-primary h-full rounded-full transition-all duration-300"
              :style="{ width: `${Math.round((progress.current / progress.total) * 100)}%` }"
            />
          </div>
        </div>

        <FormButtons
          icon="material-symbols:add"
          :is-busy="isCreating"
          :disabled="!canCreate"
          @cancel="isOpen = false"
        >
          {{ createButtonLabel }}
        </FormButtons>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import FolderSelectButton from '~/components/molecules/page-image/FolderSelectButton.vue'
import FolderSelectField from '~/components/molecules/page-image/FolderSelectField.vue'
import FormButtons from '~/components/molecules/page-image/FormButtons.vue'
import NameDescriptionFields from '~/components/molecules/page-image/NameDescriptionFields.vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { useCharacterCreation } from '~/composables/useCharacterCreation'
import { countImages } from '~/lib/imageFolder'

const isOpen = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ created: [] }>()

const { isSupported, name, description, folder, characterFolders, isCreating, canCreate, progress, selectFolder, selectFolders, clearFolders, reset, create } = useCharacterCreation()

const allOutfits = computed(() => (characterFolders.value ?? []).flatMap((structure) => structure.outfits))

const createButtonLabel = computed(() => {
  if (characterFolders.value) return `${characterFolders.value.length}キャラクターを一括登録`
  return folder.value ? '作成して画像を登録' : '作成'
})

const submit = async () => {
  if (!(await create())) return
  emit('created')
  isOpen.value = false
}

watch(isOpen, (open) => {
  if (open) reset()
})
</script>
