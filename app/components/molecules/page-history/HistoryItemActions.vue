<template>
  <div class="border-border bg-muted flex flex-col border-l">
    <div class="flex flex-col gap-px sm:flex-1 sm:flex-row">
      <Button
        variant="ghost"
        size="sm"
        class="text-primary hover:text-primary gap-2 sm:flex-1 sm:justify-center"
        title="チャットを開く"
        @click="selectChat(chat)"
      >
        <Icon icon="material-symbols:chat" />
        <span>開く</span>
      </Button>

      <Button
        variant="ghost"
        size="sm"
        class="gap-2 sm:flex-1 sm:justify-center"
        title="タイトルを編集"
        @click="editingChat = chat"
      >
        <Icon icon="material-symbols:edit" />
        <span>編集</span>
      </Button>
    </div>

    <div
      v-click-outside="closeMenu"
      class="relative"
    >
      <Button
        variant="ghost"
        size="sm"
        title="その他のアクション"
        @click="isMenuOpen = !isMenuOpen"
      >
        <Icon icon="material-symbols:more-vert" />
      </Button>

      <div
        v-if="isMenuOpen"
        class="border-border bg-card text-card-foreground absolute right-0 bottom-full z-50 min-w-40 rounded-lg border py-2 shadow-[0_30px_50px_rgba(15,23,42,0.12)]"
        @click="closeMenu"
      >
        <Button
          variant="ghost"
          size="sm"
          class="w-full justify-start gap-3"
          @click="toggleArchive(chat)"
        >
          <Icon :icon="chat.isArchived ? 'material-symbols:unarchive' : 'material-symbols:archive'" />
          {{ chat.isArchived ? 'アーカイブを解除' : 'アーカイブ' }}
        </Button>

        <Button
          variant="ghost"
          size="sm"
          class="w-full justify-start gap-3"
          @click="exportChat(chat)"
        >
          <Icon icon="material-symbols:download" />
          エクスポート
        </Button>

        <div class="bg-border my-2 h-px"></div>

        <Button
          variant="ghost"
          size="sm"
          class="text-destructive hover:bg-destructive/10 hover:text-destructive w-full justify-start gap-3"
          @click="deleteChat(chat)"
        >
          <Icon icon="material-symbols:delete" />
          削除
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'
import { vClickOutside } from '~/composables/useClickOutside'
import { useHistory } from '~/composables/useHistoryManagement'
import type { ChatSession } from '~/types/chat'

defineProps<{ chat: ChatSession }>()

const { editingChat, selectChat, toggleArchive, exportChat, deleteChat } = useHistory()

const isMenuOpen = ref(false)
const closeMenu = () => {
  isMenuOpen.value = false
}
</script>
