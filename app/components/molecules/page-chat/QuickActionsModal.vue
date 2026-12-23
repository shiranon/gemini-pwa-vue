<template>
  <Dialog v-model:open="isOpen">
    <DialogTrigger
      as-child
      class="size-10 rounded-md sm:size-13"
    >
      <Button :disabled="disabled">
        <Icon
          icon="icon-park-solid:scan-setting"
          class="size-6 sm:size-8"
        />
      </Button>
    </DialogTrigger>
    <DialogContent class="max-w-2xl">
      <DialogHeader>
        <DialogTitle>クイック設定</DialogTitle>
        <DialogDescription>ここでの変更は保存されません</DialogDescription>
      </DialogHeader>
      <div class="grid grid-cols-4 gap-2 py-2 sm:gap-3 sm:p-4">
        <QuickSettingButton
          v-for="action in quickActions"
          :key="action.id"
          :icon="ICONS[action.id]"
          :label="action.label"
          :enabled="action.enabled"
          :description="action.description"
          @toggle="toggleAction(action.id)"
        />
      </div>
      <DialogHeader>
        <DialogTitle>クイックアクション</DialogTitle>
        <DialogDescription class="sr-only"> よく使用するアクションを実行できます。 </DialogDescription>
      </DialogHeader>
      <div class="grid grid-cols-3 gap-2 py-2 sm:gap-3 sm:p-4">
        <QuickActionButton
          :icon="FileText"
          label="要約作成"
          description="会話を要約"
          :disabled="isOllama || !canSummarize || isSummarizing"
          @click="summarize"
        />
        <QuickActionButton
          :icon="Settings"
          label="関数設定"
          description="関数のオンオフ"
          @click="isFunctionModalOpen = true"
        />
      </div>

      <FunctionToggleModal v-model:open="isFunctionModalOpen" />

      <DialogFooter>
        <Button
          variant="outline"
          @click="isOpen = false"
        >
          閉じる
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Icon } from '@iconify/vue'
import { Bot, Brain, BrainCircuit, FileText, FunctionSquare, Languages, MessagesSquare, RefreshCw, Search, Settings, SpellCheck, User, UserCircle } from 'lucide-vue-next'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from '~/components/ui/dialog'
import { Button } from '~/components/ui/button'
import QuickSettingButton from './QuickSettingButton.vue'
import QuickActionButton from './QuickActionButton.vue'
import FunctionToggleModal from './FunctionToggleModal.vue'
import { useQuickActions } from '~/composables/useQuickActions'

const ICONS = {
  'thinking-mode': Brain,
  'thinking-process': BrainCircuit,
  translation: Languages,
  'google-search': Search,
  autoRetry: RefreshCw,
  proofreading: SpellCheck,
  functionCalling: FunctionSquare,
  summary: FileText,
  dummyUserPrompt: User,
  dummyModelPrompt: Bot,
  avatarEnabled: UserCircle,
  hideSystemPromptInChat: MessagesSquare,
}

defineProps<{
  disabled?: boolean
  canSummarize?: boolean
  isSummarizing?: boolean
}>()

const emit = defineEmits<{
  summarize: []
}>()

const isOpen = ref(false)
const isFunctionModalOpen = ref(false)
const { quickActions, isOllama, toggleAction } = useQuickActions()

const summarize = () => {
  emit('summarize')
  isOpen.value = false
}
</script>
