<template>
  <SettingSection
    title="思考プロセス翻訳設定"
    description="AI思考プロセスの翻訳機能と詳細設定"
    :default-open="false"
  >
    <SettingToggle
      v-model="settings.enableThoughtTranslation"
      label="思考プロセス翻訳"
      description="日本語翻訳を有効化"
    />

    <SettingItem
      name="thoughtTranslationProvider"
      label="翻訳プロバイダ"
      description="Gemini または DeepL を選択"
    >
      <OptionSelect
        v-model="settings.thoughtTranslationProvider"
        placeholder="翻訳プロバイダを選択"
        :options="PROVIDER_OPTIONS"
      />
    </SettingItem>

    <SettingItem
      name="thoughtTranslationModel"
      label="翻訳用モデル"
      description="思考プロセス翻訳に使用するモデル"
    >
      <OptionSelect
        v-model="settings.thoughtTranslationModel"
        placeholder="翻訳用モデルを選択"
        :options="modelOptions"
      />
    </SettingItem>

    <SettingItem
      v-if="settings.enableThoughtTranslation && settings.thoughtTranslationProvider === 'deepl'"
      name="deeplApiKey"
      label="DeepL APIキー"
      description="DeepLのAPIキーを入力"
    >
      <Input
        v-model="settings.deeplApiKey"
        type="password"
        placeholder="DEEPL-..."
      />
    </SettingItem>
  </SettingSection>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SettingItem from '~/components/molecules/page-setting/SettingItem.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import OptionSelect from '~/components/molecules/page-setting/OptionSelect.vue'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import { Input } from '~/components/ui/input'
import { useGeminiModelOptions } from '~/composables/useGeminiModelOptions'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const PROVIDER_OPTIONS = [
  { value: 'gemini', label: 'Gemini' },
  { value: 'deepl', label: 'DeepL' },
] as const

const { settings } = useSettingsDraft()
const { modelOptions } = useGeminiModelOptions(computed(() => settings.value.apiKey))
</script>
