<template>
  <SettingSection
    title="パフォーマンス設定"
    description="生成パラメータとパフォーマンス調整"
  >
    <SettingItem
      name="temperature"
      label="Temperature"
      description="応答のランダム性 (0.0: 決定的, 2.0: より創造的)"
      :value="profile.temperature ?? 1"
    >
      <NumberSlider
        v-model="profile.temperature"
        :min="0"
        :max="2"
        :step="0.1"
        :fallback="1"
      />
    </SettingItem>

    <SettingItem
      name="maxTokens"
      label="最大トークン数"
    >
      <Input
        :model-value="profile.maxTokens ?? undefined"
        type="number"
        placeholder="制限なし"
        :min="1"
        :max="32768"
        @update:model-value="(value) => (profile.maxTokens = Number(value) || null)"
      />
    </SettingItem>

    <SettingItem
      name="topK"
      label="Top-K"
      :value="profile.topK ?? 1"
    >
      <NumberSlider
        v-model="profile.topK"
        :min="1"
        :max="40"
        :step="1"
        :fallback="1"
      />
    </SettingItem>

    <SettingItem
      name="topP"
      label="Top-P"
      :value="profile.topP ?? 0.95"
    >
      <NumberSlider
        v-model="profile.topP"
        :min="0"
        :max="1"
        :step="0.05"
        :fallback="0.95"
      />
    </SettingItem>

    <SettingItem
      name="presencePenalty"
      label="Presence Penalty"
      description="同じトピックの反復を制御 (-2.0: 反復増加, 2.0: 反復減少)"
      :value="profile.presencePenalty ?? 0"
    >
      <NumberSlider
        v-model="profile.presencePenalty"
        :min="-2"
        :max="2"
        :step="0.1"
      />
    </SettingItem>

    <SettingItem
      name="frequencyPenalty"
      label="Frequency Penalty"
      description="単語の出現頻度制御 (-2.0: 頻出増加, 2.0: 頻出減少)"
      :value="profile.frequencyPenalty ?? 0"
    >
      <NumberSlider
        v-model="profile.frequencyPenalty"
        :min="-2"
        :max="2"
        :step="0.1"
      />
    </SettingItem>

    <!-- 思考機能設定（Ollamaでは非対応） -->
    <template v-if="profile.apiProvider !== 'ollama'">
      <SettingToggle
        v-model="settings.enableThinking"
        label="思考機能有効化"
        description="AIの思考機能を有効化"
      />

      <SettingToggle
        v-model="settings.includeThoughts"
        label="思考プロセス表示"
        description="AIの思考過程を表示"
      />

      <SettingItem
        name="thinkingBudget"
        label="Thinking Budget"
        description="思考プロセス用のトークン予算 (-1: 自動, 0: 無効)"
      >
        <Input
          :model-value="profile.thinkingBudget ?? undefined"
          type="number"
          placeholder="自動 (-1)"
          :min="-1"
          :max="32768"
          :disabled="!settings.enableThinking"
          @update:model-value="(value) => (profile.thinkingBudget = Number(value) || null)"
        />
      </SettingItem>
    </template>

    <Gpt5SettingsFields v-if="profile.apiProvider === 'openai' && profile.modelName.startsWith('gpt-5')" />
  </SettingSection>
</template>

<script setup lang="ts">
import Gpt5SettingsFields from '~/components/molecules/page-setting/Gpt5SettingsFields.vue'
import SettingItem from '~/components/molecules/page-setting/SettingItem.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import NumberSlider from '~/components/molecules/page-setting/NumberSlider.vue'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import { Input } from '~/components/ui/input'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const { settings, profile } = useSettingsDraft()
</script>
