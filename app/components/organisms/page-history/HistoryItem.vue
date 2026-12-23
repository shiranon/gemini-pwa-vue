<template>
  <div class="border-border bg-card text-card-foreground hover:border-primary/40 h-full rounded-lg border transition-all duration-200 hover:shadow-[0_20px_45px_rgba(15,23,42,0.08)] hover:shadow-lg">
    <div
      class="flex h-full items-stretch"
      :class="[chat.isArchived && 'bg-muted opacity-70', batchMode && 'flex-row items-start gap-3 p-3', isSelected && 'border-primary bg-primary/10 border']"
    >
      <div
        v-if="batchMode"
        class="flex flex-shrink-0 items-start pt-4"
      >
        <input
          :id="`chat-${chat.id}`"
          type="checkbox"
          :checked="isSelected"
          class="border-border text-primary focus:ring-primary h-4 w-4 rounded"
          @change="toggleSelection(chat.id)"
        />
      </div>

      <div
        class="flex-1 transition-colors duration-200"
        :class="batchMode ? 'p-0' : 'hover:bg-muted cursor-pointer p-4'"
        @click="handleClick"
      >
        <div class="mb-2 flex items-start justify-between gap-3 sm:flex-col sm:gap-2">
          <h3 class="text-foreground flex-1 text-lg leading-tight font-semibold break-words">{{ chat.title }}</h3>
          <div class="flex flex-shrink-0 flex-wrap gap-2 sm:self-start">
            <span
              v-if="chat.isArchived"
              class="bg-accent text-accent-foreground rounded-full px-2 py-1 text-xs font-medium whitespace-nowrap"
              >アーカイブ</span
            >
            <span class="bg-primary/10 text-primary rounded-full px-2 py-1 text-xs font-medium whitespace-nowrap">{{ chat.messages.length }}件</span>
          </div>
        </div>

        <div class="mt-2">
          <div class="text-muted-foreground mb-2 flex gap-4 text-sm sm:flex-col sm:gap-1">
            <span> 作成: {{ formatDate(chat.createdAt) }} </span>
            <span> 更新: {{ formatDate(chat.updatedAt) }} </span>
          </div>

          <div
            v-if="latestMessage"
            class="text-muted-foreground text-sm leading-relaxed"
          >
            <span class="text-foreground font-medium"> {{ latestMessage.role === 'user' ? 'あなた' : 'アシスタント' }}: </span>
            <span class="ml-1">{{ truncateMessage(latestMessage.content) }}</span>
          </div>
        </div>
      </div>

      <HistoryItemActions
        v-if="!batchMode"
        :chat="chat"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import HistoryItemActions from '~/components/molecules/page-history/HistoryItemActions.vue'
import { useHistory } from '~/composables/useHistoryManagement'
import { formatDate, truncateMessage } from '~/lib/format'
import type { ChatSession } from '~/types/chat'

const { chat } = defineProps<{ chat: ChatSession }>()

const { batchMode, selectedIds, selectChat, toggleSelection } = useHistory()

const isSelected = computed(() => selectedIds.value.has(chat.id))
const latestMessage = computed(() => chat.messages.at(-1))

const handleClick = () => {
  if (batchMode.value) toggleSelection(chat.id)
  else void selectChat(chat)
}
</script>
