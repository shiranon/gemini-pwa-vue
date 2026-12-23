<template>
  <div class="space-y-4">
    <SettingToggle
      v-model="settings.enableReplySound"
      label="通知音"
      description="アシスタントの新規返信時に通知音を再生"
    />

    <div
      v-if="settings.enableReplySound"
      class="space-y-4 border-l-2 border-gray-200 pl-4"
    >
      <div class="space-y-2">
        <h4 class="text-sm font-medium text-gray-700">通知音の選択</h4>
        <NotificationSoundOption
          name="デフォルト音声"
          :selected="!settings.replySoundId"
          class="bg-gray-50 hover:bg-gray-100"
          @select="settings.replySoundId = undefined"
          @preview="previewDefaultSound"
        />
      </div>

      <div
        v-if="sounds.length > 0"
        class="space-y-2"
      >
        <NotificationSoundOption
          v-for="sound in sounds"
          :key="sound.id"
          :name="sound.name"
          :detail="formatFileSize(sound.size)"
          :selected="settings.replySoundId === sound.id"
          class="bg-white hover:bg-gray-50"
          @select="settings.replySoundId = sound.id"
          @preview="previewSound(sound.id)"
        >
          <button
            type="button"
            class="rounded-lg p-2 transition-colors hover:bg-red-100"
            @click.stop="deleteSound(sound.id)"
          >
            <Icon
              icon="material-symbols:delete-outline"
              class="h-5 w-5 text-red-600"
            />
          </button>
        </NotificationSoundOption>
      </div>

      <div>
        <input
          ref="fileInput"
          type="file"
          accept="audio/*"
          class="hidden"
          @change="uploadSound"
        />
        <button
          type="button"
          class="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-blue-300 bg-blue-50 px-4 py-3 text-blue-600 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="isUploading"
          @click="fileInput?.click()"
        >
          <Icon
            :icon="isUploading ? 'material-symbols:progress-activity' : 'material-symbols:add'"
            class="h-5 w-5"
            :class="{ 'animate-spin': isUploading }"
          />
          <span class="text-sm font-medium">
            {{ isUploading ? 'アップロード中...' : 'カスタム音声を追加' }}
          </span>
        </button>
        <p class="mt-2 text-xs text-gray-500">対応形式: MP3, WAV, OGG など（5MB以下）</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue'
import { Icon } from '@iconify/vue'
import NotificationSoundOption from '~/components/molecules/page-setting/NotificationSoundOption.vue'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import { useNotificationSound } from '~/composables/useNotificationSound'
import { useSettingsDialogs } from '~/composables/useSettingsDialogs'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { formatFileSize } from '~/lib/format'
import { logger } from '~/lib/logger'
import { findSoundFileProblem } from '~/lib/notificationSound'
import type { NotificationSoundRecord } from '~/types/database'

const { settings } = useSettingsDraft()
const { showAlert, showConfirm } = useSettingsDialogs()
const { addNotificationSound, deleteNotificationSound, getNotificationSounds, previewSound, previewDefaultSound } = useNotificationSound()

const sounds = ref<NotificationSoundRecord[]>([])
const isUploading = ref(false)
const fileInput = useTemplateRef('fileInput')

const loadSounds = async () => {
  sounds.value = await getNotificationSounds()
}

onMounted(loadSounds)

const uploadSound = async () => {
  const input = fileInput.value
  const file = input?.files?.[0]
  if (!input || !file) return

  const problem = findSoundFileProblem(file)
  if (problem) {
    showAlert(problem)
    return
  }

  isUploading.value = true
  try {
    await addNotificationSound(file)
    await loadSounds()
  } catch (error) {
    logger.error('通知音のアップロードに失敗しました', { component: 'NotificationSoundSection' }, error)
    showAlert('音声ファイルのアップロードに失敗しました')
  } finally {
    isUploading.value = false
    input.value = ''
  }
}

const deleteSound = async (id: string) => {
  if (!(await showConfirm({ message: 'この通知音を削除しますか？', title: '通知音の削除' }))) return
  try {
    await deleteNotificationSound(id)
    await loadSounds()
  } catch (error) {
    logger.error('通知音の削除に失敗しました', { component: 'NotificationSoundSection' }, error)
    showAlert('通知音の削除に失敗しました')
  }
}
</script>
