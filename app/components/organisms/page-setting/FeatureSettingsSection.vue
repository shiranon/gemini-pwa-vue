<template>
  <SettingSection
    title="機能設定"
    description="アプリケーションの動作設定"
  >
    <SettingToggle
      v-model="settings.streamingOutput"
      label="ストリーミング出力"
      description="応答をリアルタイムで表示"
    />
    <SettingToggle
      v-model="settings.hideSystemPromptInChat"
      label="チャットでシステムプロンプトを非表示"
      description="チャット画面でシステムプロンプトを隠す"
    />
    <SettingToggle
      v-model="settings.enterToSend"
      label="Enterで送信"
      description="Enterキーでメッセージを送信"
    />
    <SettingToggle
      v-model="settings.enableAutoRetry"
      label="自動リトライ"
      description="エラー時の自動リトライを有効化"
    />
    <NotificationSoundSection />
    <SettingToggle
      v-model="settings.enableSwipeNavigation"
      label="スワイプナビゲーション"
      description="スワイプジェスチャーでのナビゲーションを有効化(未実装)"
      disabled
    />
  </SettingSection>
</template>

<script setup lang="ts">
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import NotificationSoundSection from '~/components/organisms/page-setting/NotificationSoundSection.vue'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const { settings } = useSettingsDraft()
</script>
