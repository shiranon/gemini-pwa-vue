<template>
  <SettingSection
    title="要約機能設定"
    description="チャット要約機能の詳細設定"
    :default-open="false"
  >
    <SettingToggle
      v-model="settings.enableSummary"
      label="要約機能"
      description="チャット要約機能を有効化"
    />

    <SettingItem
      name="summaryModelName"
      label="要約用モデル"
      description="チャット要約に使用するモデル"
    >
      <OptionSelect
        v-model="settings.summaryModelName"
        placeholder="モデルを選択"
        :options="modelOptions"
        :disabled="!settings.enableSummary"
      />
    </SettingItem>

    <SettingItem
      name="summarySystemInstruction"
      label="要約用システムプロンプト"
      description="要約機能のシステム指示"
      class="md:col-span-2"
    >
      <Textarea
        v-model="settings.summarySystemInstruction"
        placeholder="会話履歴を要約してください..."
        :disabled="!settings.enableSummary"
        :rows="3"
      />
    </SettingItem>

    <FeatureNote
      v-if="settings.enableSummary"
      icon="material-symbols:summarize"
      title="要約機能について"
    >
      チャット履歴を任意のタイミングで要約し、アシスタントメッセージとして保存します。要約後は、要約メッセージ以降の履歴のみが送信対象となります。
    </FeatureNote>
  </SettingSection>
</template>

<script setup lang="ts">
import SettingItem from '~/components/molecules/page-setting/SettingItem.vue'
import { computed } from 'vue'
import FeatureNote from '~/components/molecules/page-setting/FeatureNote.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import OptionSelect from '~/components/molecules/page-setting/OptionSelect.vue'
import { Textarea } from '~/components/ui/textarea'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import { useGeminiModelOptions } from '~/composables/useGeminiModelOptions'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const { settings } = useSettingsDraft()
const { modelOptions } = useGeminiModelOptions(computed(() => settings.value.apiKey))
</script>
