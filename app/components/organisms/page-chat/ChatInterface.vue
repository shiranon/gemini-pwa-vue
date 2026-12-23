<template>
  <div
    class="relative flex h-[calc(100vh-80px)] flex-col"
    :style="backgroundStyle"
  >
    <div
      v-if="overlayStyle"
      class="pointer-events-none absolute inset-0 z-0"
      :style="overlayStyle"
    />
    <MessageList />
    <ChatComposer />
  </div>
</template>

<script setup lang="ts">
import { onBeforeRouteLeave } from 'vue-router'
import ChatComposer from '~/components/organisms/page-chat/ChatComposer.vue'
import MessageList from '~/components/organisms/page-chat/MessageList.vue'
import { useChatBackground } from '~/composables/useChatBackground'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'

const profilesStore = useSettingsProfilesStore()
const { backgroundStyle, overlayStyle } = useChatBackground()

onBeforeRouteLeave(() => profilesStore.clearTemporarySettings())
</script>
