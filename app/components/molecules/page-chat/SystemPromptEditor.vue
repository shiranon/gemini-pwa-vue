<template>
  <section
    v-if="!settingsStore.navigationSettings.hideSystemPromptInChat"
    class="border-border bg-card text-card-foreground sticky top-0 z-50 mb-4 rounded-lg border p-4 shadow-sm"
  >
    <div class="mb-2 flex items-center justify-between">
      <h3 class="text-foreground text-base font-semibold">チャット固有のシステムプロンプト</h3>
      <div class="flex gap-2">
        <Button
          v-if="!isEditing"
          size="sm"
          variant="outline"
          @click="startEdit"
        >
          編集
        </Button>
        <template v-else>
          <Button
            size="sm"
            :disabled="isSaving"
            @click="savePrompt"
          >
            保存
          </Button>
          <Button
            size="sm"
            variant="ghost"
            :disabled="isSaving"
            @click="isEditing = false"
          >
            キャンセル
          </Button>
        </template>
      </div>
    </div>
    <div v-if="isEditing">
      <Textarea
        v-model="draft"
        :rows="6"
        placeholder="このチャット用の役割や方針を記述..."
        class="max-h-[60vh] w-full resize-none overflow-y-auto"
      />
    </div>
    <div
      v-else
      class="border-border bg-muted text-foreground rounded-md border p-3 whitespace-pre-wrap"
    >
      {{ excerpt || '（未設定）' }}
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Textarea } from '~/components/ui/textarea'
import { useChatStore } from '~/stores/chat'
import { useSettingsStore } from '~/stores/settings'

const EXCERPT_LENGTH = 100

const chatStore = useChatStore()
const settingsStore = useSettingsStore()

const isEditing = ref(false)
const isSaving = ref(false)
const draft = ref('')

const excerpt = computed(() => chatStore.systemPrompt.slice(0, EXCERPT_LENGTH) + (chatStore.systemPrompt.length > EXCERPT_LENGTH ? '...' : ''))

const startEdit = () => {
  draft.value = chatStore.systemPrompt
  isEditing.value = true
}

const savePrompt = async () => {
  chatStore.setSystemPrompt(draft.value)
  isSaving.value = true
  await chatStore.saveSession()
  isSaving.value = false
  isEditing.value = false
}

// 編集中の内容を、別のチャットに保存しないようにする
watch(
  () => chatStore.sessionId,
  () => (isEditing.value = false)
)
</script>
