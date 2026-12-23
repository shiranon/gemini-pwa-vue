<template>
  <TextFeatureSection
    v-model:enabled="settings.enableProofreading"
    v-model:model-name="settings.proofreadingModelName"
    v-model:system-instruction="settings.proofreadingSystemInstruction"
    name="proofreading"
    feature="校正"
    target="文章校正"
    placeholder="文章を校正してください..."
  >
    AI生成テキストの文法、表現、語彙などを自動的に校正します。校正用モデルとシステムプロンプトを設定できます。
  </TextFeatureSection>
</template>

<script setup lang="ts">
import TextFeatureSection from '~/components/molecules/page-setting/TextFeatureSection.vue'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const { settings } = useSettingsDraft()
</script>
