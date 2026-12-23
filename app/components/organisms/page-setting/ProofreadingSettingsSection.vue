<template>
  <SettingSection
    title="校正機能設定"
    description="文章校正機能の詳細設定"
    :default-open="false"
  >
    <SettingToggle
      v-model="settings.enableProofreading"
      label="校正機能"
      description="文章校正機能を有効化"
    />

    <SettingItem
      name="proofreadingModelName"
      label="校正用モデル"
      description="文章校正に使用するモデル"
    >
      <OptionSelect
        v-model="settings.proofreadingModelName"
        placeholder="モデルを選択"
        :options="modelOptions"
        :disabled="!settings.enableProofreading"
      />
    </SettingItem>

    <SettingItem
      name="proofreadingSystemInstruction"
      label="校正用システムプロンプト"
      description="校正機能のシステム指示"
      class="md:col-span-2"
    >
      <Textarea
        v-model="settings.proofreadingSystemInstruction"
        placeholder="文章を校正してください..."
        :disabled="!settings.enableProofreading"
        :rows="3"
      />
    </SettingItem>

    <FeatureNote
      v-if="settings.enableProofreading"
      icon="material-symbols:spellcheck"
      title="校正機能について"
    >
      AI生成テキストの文法、表現、語彙などを自動的に校正します。校正用モデルとシステムプロンプトを設定できます。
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
