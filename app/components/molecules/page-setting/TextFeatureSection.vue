<template>
  <SettingSection
    :title="`${feature}機能設定`"
    :description="`${target}機能の詳細設定`"
    :default-open="false"
  >
    <SettingToggle
      v-model="isEnabled"
      :label="`${feature}機能`"
      :description="`${target}機能を有効化`"
    />

    <SettingItem
      :name="`${name}ModelName`"
      :label="`${feature}用モデル`"
      :description="`${target}に使用するモデル`"
    >
      <GeminiModelSelect
        v-model="modelName"
        :disabled="!isEnabled"
      />
    </SettingItem>

    <SettingItem
      :name="`${name}SystemInstruction`"
      :label="`${feature}用システムプロンプト`"
      :description="`${feature}機能のシステム指示`"
      class="md:col-span-2"
    >
      <Textarea
        v-model="systemInstruction"
        :placeholder="placeholder"
        :disabled="!isEnabled"
        :rows="3"
      />
    </SettingItem>

    <FeatureNote
      v-if="isEnabled"
      :icon="NOTE_ICONS[name]"
      :title="`${feature}機能について`"
    >
      <slot />
    </FeatureNote>
  </SettingSection>
</template>

<script setup lang="ts">
import FeatureNote from '~/components/molecules/page-setting/FeatureNote.vue'
import GeminiModelSelect from '~/components/molecules/page-setting/GeminiModelSelect.vue'
import SettingItem from '~/components/molecules/page-setting/SettingItem.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import { Textarea } from '~/components/ui/textarea'

const NOTE_ICONS = { proofreading: 'material-symbols:spellcheck', summary: 'material-symbols:summarize' }

/** Gemini に文章を渡して処理させる機能（校正・要約）の設定 */
defineProps<{
  /** 設定項目名の先頭 */
  name: 'proofreading' | 'summary'
  /** 例: 要約 */
  feature: string
  /** 例: チャット要約 */
  target: string
  placeholder: string
}>()

const isEnabled = defineModel<boolean>('enabled', { required: true })
const modelName = defineModel<string>('modelName', { required: true })
const systemInstruction = defineModel<string>('systemInstruction', { required: true })
</script>
