<template>
  <div class="border-border bg-card text-card-foreground mb-6 min-h-[400px] rounded-lg border p-6 shadow-sm">
    <div
      v-if="loading"
      class="flex items-center justify-center py-12"
    >
      <Icon
        icon="material-symbols:progress-activity"
        class="text-primary mr-2 h-8 w-8 animate-spin"
      />
      <span class="text-muted-foreground">読み込み中...</span>
    </div>

    <div
      v-else-if="error"
      class="py-12 text-center"
    >
      <Icon
        icon="material-symbols:warning"
        class="text-destructive mx-auto mb-4 h-16 w-16"
      />
      <p class="text-muted-foreground mb-4">{{ error }}</p>
      <Button @click="loadChats">再読み込み</Button>
    </div>

    <div
      v-else-if="visibleChats.length === 0"
      class="py-12 text-center"
    >
      <Icon
        icon="material-symbols:chat-bubble-outline"
        class="text-muted-foreground mx-auto mb-4 h-16 w-16"
      />
      <p class="text-muted-foreground mb-4">{{ searchQuery ? '検索結果が見つかりませんでした' : 'チャット履歴がありません' }}</p>
      <Button @click="createNewChat">{{ searchQuery ? '新規チャットを作成' : '最初のチャットを作成' }}</Button>
    </div>

    <template v-else>
      <div class="bg-background grid grid-cols-1 gap-4 sm:gap-3 lg:grid-cols-2">
        <div
          v-for="chat in visibleChats"
          :key="chat.id"
          class="animate-in fade-in slide-in-from-bottom-5 duration-300 ease-out nth-[2n]:delay-100 nth-[3n]:delay-200"
        >
          <HistoryItem :chat="chat" />
        </div>
      </div>

      <PaginationControls
        v-if="totalPages > 1"
        class="mt-8"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import PaginationControls from '~/components/molecules/page-history/PaginationControls.vue'
import HistoryItem from '~/components/organisms/page-history/HistoryItem.vue'
import { Button } from '~/components/ui/button'
import { useHistory } from '~/composables/useHistoryManagement'

const { loading, error, visibleChats, searchQuery, totalPages, loadChats, createNewChat } = useHistory()
</script>
