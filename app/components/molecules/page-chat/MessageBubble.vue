<template>
  <div
    class="relative transform-gpu border break-words hyphens-auto shadow-sm transition-all duration-200"
    :class="[message.role === 'user' ? 'ml-2' : 'mr-2', reply?.error && 'border-destructive/40 ring-destructive/40 ring-1']"
    :style="bubbleStyle"
  >
    <MessageEditor
      v-if="isEditing"
      v-model="draft"
      :style="contentStyle"
      @save="saveEdit"
      @cancel="isEditing = false"
    />
    <MarkdownRenderer
      v-else
      class="text-foreground mb-2"
      :style="contentStyle"
      :content="message.content"
    />

    <FunctionCallDisplay
      v-if="reply?.functionCalls?.length"
      :function-calls="reply.functionCalls"
      :function-results="reply.functionResults"
      :font-size="messageAppearanceSettings.functionCallFontSize"
    />
    <ThoughtProcessDisplay
      v-if="thoughts"
      :text="thoughts"
      :font-size="messageAppearanceSettings.thoughtFontSize"
    />
    <MessageAttachments
      v-if="message.role === 'user' && message.attachments?.length"
      :attachments="message.attachments"
    />

    <div class="text-muted-foreground mt-2 text-sm">{{ formatMessageTimestamp(message.createdAt) }}</div>

    <div
      v-if="!isEditing"
      class="border-border mt-3 flex gap-1 border-t pt-2"
      :class="[message.role === 'user' && 'justify-end']"
    >
      <MessageActionButton
        icon="material-symbols:edit-outline"
        @click="startEdit"
      />
      <MessageActionButton
        icon="material-symbols:content-copy-outline"
        @click="copyContent"
      />
      <MessageActionButton
        v-if="message.role === 'user'"
        icon="material-symbols:refresh-rounded"
        @click="emit('retry')"
      />
      <MessageActionButton
        icon="material-symbols:delete-outline"
        class="text-destructive hover:bg-destructive/10"
        @click="isConfirmingDelete = true"
      />
    </div>

    <ConfirmDialog
      v-model="isConfirmingDelete"
      title="メッセージを削除"
      description="このメッセージを削除してもよろしいですか？この操作は取り消すことができません。"
      confirm-text="削除する"
      is-dangerous
      @confirm="chatStore.deleteMessage(message.id)"
    />
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import MarkdownRenderer from '~/components/common/MarkdownRenderer.vue'
import ConfirmDialog from '~/components/molecules/dialogs/ConfirmDialog.vue'
import FunctionCallDisplay from '~/components/molecules/page-chat/FunctionCallDisplay.vue'
import MessageActionButton from '~/components/molecules/page-chat/MessageActionButton.vue'
import MessageAttachments from '~/components/molecules/page-chat/MessageAttachments.vue'
import MessageEditor from '~/components/molecules/page-chat/MessageEditor.vue'
import ThoughtProcessDisplay from '~/components/molecules/page-chat/ThoughtProcessDisplay.vue'
import { isAssistantMessage } from '~/lib/chat/session'
import { hexToRgba } from '~/lib/color'
import { formatMessageTimestamp } from '~/lib/format'
import { logger } from '~/lib/logger'
import { useChatStore } from '~/stores/chat'
import { useSettingsStore } from '~/stores/settings'
import type { Message } from '~/types/chat'

const props = defineProps<{ message: Message }>()
const emit = defineEmits<{ retry: [] }>()

const chatStore = useChatStore()
const { messageAppearanceSettings, settings } = storeToRefs(useSettingsStore())

const isEditing = ref(false)
const draft = ref('')
const isConfirmingDelete = ref(false)

const reply = computed(() => (isAssistantMessage(props.message) ? props.message : undefined))

const thoughts = computed(() => {
  if (!settings.value.includeThoughts) return undefined
  const translation = settings.value.enableThoughtTranslation ? reply.value?.translatedThoughts : undefined
  return translation ?? reply.value?.thoughts
})

const bubbleStyle = computed(() => {
  const { userBubbleColor, assistantBubbleColor, fontFamily, opacity, bubbleRadius, bubblePaddingX, bubblePaddingY } = messageAppearanceSettings.value
  const isUser = props.message.role === 'user'
  const color = isUser ? userBubbleColor : assistantBubbleColor
  return {
    fontFamily: fontFamily || 'var(--message-font-family)',
    backgroundColor: hexToRgba(color, opacity),
    borderRadius: `${bubbleRadius}px`,
    padding: `${bubblePaddingY}px ${bubblePaddingX}px`,
    borderColor: hexToRgba(color, isUser ? 0.45 : 0.35),
    color: 'var(--foreground)',
  }
})

const contentStyle = computed(() => ({ fontSize: `${messageAppearanceSettings.value.messageFontSize}px`, lineHeight: 1.6 }))

const startEdit = () => {
  draft.value = props.message.content
  isEditing.value = true
}

const saveEdit = async () => {
  isEditing.value = false
  const content = draft.value.trim()
  if (content !== props.message.content) await chatStore.editMessage(props.message.id, content)
}

const copyContent = async () => {
  try {
    await navigator.clipboard.writeText(props.message.content)
  } catch (error) {
    logger.error('メッセージをコピーできませんでした', { component: 'MessageBubble' }, error)
  }
}
</script>
