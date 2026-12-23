<template>
  <slot v-if="!avatarSettings.enabled" />
  <div
    v-else
    class="flex items-start gap-3"
    :class="[isUser && 'flex-row-reverse']"
  >
    <Avatar
      class="mt-2 shrink-0"
      :style="{ width: `${avatarSettings.size}px`, height: `${avatarSettings.size}px` }"
    >
      <AvatarImage
        v-if="avatar.imageUrl"
        :src="avatar.imageUrl"
        :alt="`${role} avatar`"
      />
      <AvatarFallback>{{ isUser ? 'U' : 'AI' }}</AvatarFallback>
    </Avatar>
    <div class="min-w-0 flex-1">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { useSettingsStore } from '~/stores/settings'
import type { MessageRole } from '~/types/chat'

const props = defineProps<{ role: MessageRole }>()

const { avatarSettings } = storeToRefs(useSettingsStore())

const isUser = computed(() => props.role === 'user')
const avatar = computed(() => (isUser.value ? avatarSettings.value.defaultUserAvatar : avatarSettings.value.defaultAssistantAvatar))
</script>
