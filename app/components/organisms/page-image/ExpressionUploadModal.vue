<template>
  <Dialog
    default-open
    @update:open="emit('close')"
  >
    <DialogContent class="max-w-2xl">
      <DialogHeader>
        <DialogTitle>表情画像をアップロード</DialogTitle>
        <DialogDescription>{{ characterName }} - {{ outfit.name }}</DialogDescription>
      </DialogHeader>

      <div class="mb-6">
        <div class="flex gap-2">
          <Button
            :variant="uploadMode === 'single' ? 'default' : 'outline'"
            @click="uploadMode = 'single'"
          >
            単一画像
          </Button>
          <Button
            :variant="uploadMode === 'bulk' ? 'default' : 'outline'"
            @click="uploadMode = 'bulk'"
          >
            一括アップロード
          </Button>
        </div>
      </div>

      <!-- 単一画像アップロード -->
      <div
        v-if="uploadMode === 'single'"
        class="space-y-4"
      >
        <div>
          <label class="text-sm font-medium">表情名</label>
          <Input
            v-model="expression"
            placeholder="表情名を入力（例：笑顔、怒り、悲しみ）"
            class="mt-1"
            :disabled="isUploading"
          />
        </div>

        <div>
          <label class="text-sm font-medium">画像ファイル</label>
          <div class="mt-1">
            <ImageFilePicker
              :disabled="isUploading"
              @select="selectSingleFile"
            >
              {{ singleFile ? singleFile.name : '画像を選択' }}
            </ImageFilePicker>
            <div
              v-if="singleFile"
              class="text-muted-foreground mt-2 text-sm"
            >
              サイズ: {{ formatFileSize(singleFile.size) }}
            </div>
          </div>
        </div>

        <Button
          :disabled="!expression.trim() || !singleFile || isUploading"
          class="w-full"
          @click="submitSingle"
        >
          <BusyIcon
            icon="material-symbols:upload"
            :is-busy="isUploading"
          />
          アップロード
        </Button>
      </div>

      <!-- 一括アップロード -->
      <div
        v-else
        class="space-y-4"
      >
        <div>
          <label class="text-sm font-medium">画像ファイル（複数選択可）</label>
          <p class="text-muted-foreground mt-1 text-xs">ファイル名が表情名として使用されます（拡張子は除く）</p>
          <div class="mt-1">
            <ImageFilePicker
              multiple
              :disabled="isUploading"
              @select="selectBulkFiles"
            >
              画像を選択（複数可）
            </ImageFilePicker>
          </div>
        </div>

        <SelectedFileList
          v-if="bulkFiles.length > 0"
          :files="bulkFiles"
          @remove="removeBulkFile"
        />

        <Button
          :disabled="bulkFiles.length === 0 || isUploading"
          class="w-full"
          @click="submitBulk"
        >
          <BusyIcon
            icon="material-symbols:upload"
            :is-busy="isUploading"
          />
          {{ bulkFiles.length }}枚をアップロード
        </Button>
      </div>

      <UploadResult
        v-if="uploadResult"
        :result="uploadResult"
      >
        <template #retry>
          <Button
            v-if="uploadMode === 'bulk' && bulkFiles.length > 0"
            variant="outline"
            size="sm"
            :disabled="isUploading"
            @click="submitBulk"
          >
            <RefreshCw class="mr-2 h-4 w-4" />
            再試行
          </Button>
        </template>
      </UploadResult>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { RefreshCw } from 'lucide-vue-next'
import BusyIcon from '~/components/molecules/page-image/BusyIcon.vue'
import ImageFilePicker from '~/components/molecules/page-image/ImageFilePicker.vue'
import SelectedFileList from '~/components/molecules/page-image/SelectedFileList.vue'
import UploadResult from '~/components/molecules/page-image/UploadResult.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { useExpressionUpload } from '~/composables/useExpressionUpload'
import { formatFileSize } from '~/lib/format'
import type { CharacterOutfitRecord } from '~/types/database'

const props = defineProps<{
  characterName: string
  outfit: CharacterOutfitRecord
}>()

const emit = defineEmits<{
  close: []
  uploaded: []
}>()

const uploadMode = ref<'single' | 'bulk'>('single')
const { isUploading, expression, singleFile, bulkFiles, uploadResult, selectSingleFile, selectBulkFiles, removeBulkFile, uploadSingle, uploadBulk } = useExpressionUpload(() => props.outfit)

/** 結果を読めるように、少し待ってから閉じる */
const finish = (delayMs: number) => {
  emit('uploaded')
  setTimeout(() => emit('close'), delayMs)
}

const submitSingle = async () => {
  if (await uploadSingle()) finish(1000)
}

const submitBulk = async () => {
  if (await uploadBulk()) finish(2000)
}
</script>
