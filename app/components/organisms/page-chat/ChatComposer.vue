<template>
  <AttachmentInputList />
  <div class="border-border bg-background/90 sticky bottom-0 z-20 flex gap-2 border-t p-2 shadow-lg backdrop-blur">
    <div class="flex flex-col gap-1">
      <QuickActionsModal
        :disabled="isSending"
        :can-summarize="canSummarize"
        :is-summarizing="isSummarizing"
        @summarize="summarize"
      />
      <ProfileSelect
        :profiles="profilesStore.sortedProfiles"
        :selected-profile-id="profilesStore.activeProfileId"
        mode="avatar-only"
        @update:selected-profile-id="switchProfile"
      />
    </div>
    <textarea
      id="chat-input"
      v-model="inputText"
      :disabled="isSending"
      placeholder="メッセージを入力..."
      class="border-input focus:border-primary focus:ring-primary min-h-[80px] flex-1 resize-none rounded-lg border p-4 text-lg focus:ring-2 focus:outline-none"
      @keydown.enter="handleEnter"
    />
    <div class="flex flex-col gap-2">
      <Button
        v-if="isSending"
        class="size-10 p-2 text-lg sm:size-11"
        @click="cancel"
      >
        <Icon
          icon="material-symbols:stop-circle-outline"
          width="24"
          height="24"
        />
      </Button>
      <Button
        v-else
        :disabled="isEmpty"
        class="size-10 p-2 text-lg sm:size-11"
        @click="submit"
      >
        送
      </Button>
      <AttachmentButton :disabled="isSending" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'
import AttachmentButton from '~/components/molecules/page-chat/AttachmentButton.vue'
import AttachmentInputList from '~/components/molecules/page-chat/AttachmentInputList.vue'
import QuickActionsModal from '~/components/molecules/page-chat/QuickActionsModal.vue'
import ProfileSelect from '~/components/molecules/page-setting/ProfileSelect.vue'
import { Button } from '~/components/ui/button'
import { useChatSending } from '~/composables/useChatSending'
import { useChatSummary } from '~/composables/useChatSummary'
import { logger } from '~/lib/logger'
import { useChatStore } from '~/stores/chat'
import { useSettingsStore } from '~/stores/settings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'

const chatStore = useChatStore()
const settingsStore = useSettingsStore()
const profilesStore = useSettingsProfilesStore()
const { isSending, send, cancel } = useChatSending()
const { canSummarize, isSummarizing, summarize } = useChatSummary()

const inputText = ref('')
const isEmpty = computed(() => !inputText.value.trim() && chatStore.attachedFiles.length === 0)

const submit = async () => {
  if (isEmpty.value) return
  await send(inputText.value, chatStore.attachedFiles, () => {
    inputText.value = ''
    chatStore.clearAttachments()
  })
}

const handleEnter = async (event: KeyboardEvent) => {
  // 変換を確定するためのEnterでは送信しない
  if (event.isComposing || event.shiftKey || !settingsStore.settings.enterToSend) return
  event.preventDefault()
  await submit()
}

const switchProfile = async (profileId: string | null) => {
  if (!profileId) return
  try {
    profilesStore.applyProfileToSettings(profileId)
    await profilesStore.saveProfiles()
    toast.success('プロファイルを切り替えました')
  } catch (error) {
    logger.error('プロファイルを切り替えられませんでした', { component: 'ChatComposer' }, error)
    toast.error('プロファイルの切り替えに失敗しました')
  }
}
</script>
