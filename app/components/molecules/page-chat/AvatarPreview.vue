<template>
  <div class="space-y-4">
    <div
      class="flex items-start justify-end"
      :class="{ 'gap-3': avatarSettings.avatarEnabled }"
    >
      <div
        class="relative ml-2 transform-[translateZ(0)] border wrap-break-word hyphens-auto shadow-sm"
        :style="getBubbleStyle(appearance, appearance.userBubbleColor, 0.45)"
      >
        <div
          class="text-foreground leading-[1.6]"
          :style="{ fontSize: `${appearance.messageFontSize}px` }"
        >
          こんにちは！
        </div>
      </div>
      <Avatar
        v-if="avatarSettings.avatarEnabled"
        :style="avatarStyle"
        class="shrink-0"
      >
        <AvatarImage
          v-if="avatarSettings.defaultUserAvatar.imageUrl"
          :src="avatarSettings.defaultUserAvatar.imageUrl"
          alt="User avatar"
        />
        <AvatarFallback>U</AvatarFallback>
      </Avatar>
    </div>

    <div
      class="flex items-start"
      :class="{ 'gap-3': avatarSettings.avatarEnabled }"
    >
      <Avatar
        v-if="avatarSettings.avatarEnabled"
        :style="avatarStyle"
        class="shrink-0"
      >
        <AvatarImage
          v-if="avatarSettings.defaultAssistantAvatar.imageUrl"
          :src="avatarSettings.defaultAssistantAvatar.imageUrl"
          alt="Assistant avatar"
        />
        <AvatarFallback>AI</AvatarFallback>
      </Avatar>
      <div
        class="relative mr-2 transform-[translateZ(0)] border wrap-break-word hyphens-auto shadow-sm"
        :style="getBubbleStyle(appearance, appearance.assistantBubbleColor, 0.35)"
      >
        <div
          class="text-foreground leading-[1.6]"
          :style="{ fontSize: `${appearance.messageFontSize}px` }"
        >
          こんにちは！
          <br />
          これはアシスタントのメッセージプレビューです！
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Avatar, AvatarImage, AvatarFallback } from '~/components/ui/avatar'
import { getBubbleStyle } from '~/lib/appearance'
import { useSettingsStore } from '~/stores/settings'
import type { AvatarSettings } from '~/types/settings'

const props = defineProps<{
  avatarSettings: AvatarSettings
}>()

const settingsStore = useSettingsStore()
/** バブルの見た目は、保存済みの設定で表示する */
const appearance = computed(() => settingsStore.messageAppearanceSettings)
const avatarStyle = computed(() => ({ width: `${props.avatarSettings.avatarSize}px`, height: `${props.avatarSettings.avatarSize}px` }))
</script>
