<template>
  <div
    ref="container"
    class="z-10 flex-1 space-y-6 overflow-y-auto px-4 pb-6"
  >
    <SystemPromptEditor />
    <MessageAvatarFrame
      v-for="message in chatStore.visibleMessages"
      :key="message.id"
      :role="message.role"
    >
      <MessageBubble
        :message="message"
        class="animate-in fade-in slide-in-from-bottom-[10px] duration-300"
        @retry="askRetry(message)"
      />
    </MessageAvatarFrame>
    <RetryConfirmDialog
      v-model="isRetryDialogOpen"
      :content="retryTarget?.content ?? ''"
      :deleted-count="deletedCount"
      @confirm="retry"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import RetryConfirmDialog from '~/components/molecules/dialogs/RetryConfirmDialog.vue'
import MessageAvatarFrame from '~/components/molecules/page-chat/MessageAvatarFrame.vue'
import MessageBubble from '~/components/molecules/page-chat/MessageBubble.vue'
import SystemPromptEditor from '~/components/molecules/page-chat/SystemPromptEditor.vue'
import { useChatSending } from '~/composables/useChatSending'
import { useChatStore } from '~/stores/chat'
import type { Message } from '~/types/chat'

const chatStore = useChatStore()
const { isSending, resend } = useChatSending()

const container = useTemplateRef('container')
const scrollToBottom = () => {
  if (container.value) container.value.scrollTop = container.value.scrollHeight
}
onMounted(scrollToBottom)
watch(
  () => chatStore.visibleMessages.length,
  async () => {
    await nextTick()
    scrollToBottom()
  }
)

const isRetryDialogOpen = ref(false)
const retryTarget = shallowRef<Message>()
const deletedCount = computed(() => chatStore.visibleMessages.length - chatStore.visibleMessages.findIndex(({ id }) => id === retryTarget.value?.id))

const askRetry = (message: Message) => {
  if (isSending.value) return
  retryTarget.value = message
  isRetryDialogOpen.value = true
}

const retry = async () => {
  if (!retryTarget.value) return
  await chatStore.deleteMessagesAfter(retryTarget.value.id)
  await resend()
}
</script>
