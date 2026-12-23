<template>
  <TextFeatureSection
    v-model:enabled="settings.enableSummary"
    v-model:model-name="settings.summaryModelName"
    v-model:system-instruction="settings.summarySystemInstruction"
    name="summary"
    feature="要約"
    target="チャット要約"
    placeholder="会話履歴を要約してください..."
  >
    チャット履歴を任意のタイミングで要約し、アシスタントメッセージとして保存します。要約後は、要約メッセージ以降の履歴のみが送信対象となります。
  </TextFeatureSection>
</template>

<script setup lang="ts">
import TextFeatureSection from '~/components/molecules/page-setting/TextFeatureSection.vue'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const { settings } = useSettingsDraft()
</script>
