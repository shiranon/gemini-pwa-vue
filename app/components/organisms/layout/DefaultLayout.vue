<template>
  <div class="bg-background text-foreground flex min-h-screen flex-col">
    <AppHeader />

    <main class="flex flex-1 flex-col">
      <slot />
    </main>

    <ClientOnly>
      <PWANotification
        v-if="offlineReady || needRefresh"
        type="update"
        :message="offlineReady ? 'オフラインで利用可能です' : '新しいバージョンが利用可能です'"
        :show-primary-action="needRefresh"
        primary-action-label="更新"
        secondary-action-label="閉じる"
        @primary-action="updateServiceWorker()"
        @secondary-action="cancelPrompt"
      />

      <PWANotification
        v-else-if="canInstall"
        type="install"
        message="このアプリをインストールできます"
        primary-action-label="インストール"
        secondary-action-label="キャンセル"
        @primary-action="install"
        @secondary-action="cancelInstall"
      />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import { useRegisterSW } from 'virtual:pwa-register/vue'
import AppHeader from '~/components/molecules/layout/AppHeader.vue'
import PWANotification from '~/components/molecules/layout/PWANotification.vue'
import { useInstallPrompt } from '~/composables/useInstallPrompt'

const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW({ immediate: true })
const { canInstall, install, cancelInstall } = useInstallPrompt()

const cancelPrompt = () => {
  offlineReady.value = false
  needRefresh.value = false
}
</script>
