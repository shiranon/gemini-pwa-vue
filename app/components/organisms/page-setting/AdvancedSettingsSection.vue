<template>
  <SettingSection
    title="高度な設定"
    description="詳細な動作調整"
  >
    <SettingItem
      name="streamingSpeed"
      label="ストリーミング速度"
      description="文字表示の間隔（小さいほど速い）"
      :value="`${settings.streamingSpeed}ms`"
    >
      <NumberSlider
        v-model="settings.streamingSpeed"
        :min="10"
        :max="200"
        :step="10"
      />
    </SettingItem>

    <SettingItem
      name="maxRetries"
      label="最大リトライ回数"
    >
      <Input
        :model-value="settings.maxRetries"
        type="number"
        :min="0"
        :max="10"
        :disabled="!settings.enableAutoRetry"
        @update:model-value="(value) => (settings.maxRetries = Number(value))"
      />
    </SettingItem>

    <SettingToggle
      v-model="settings.useFixedRetryDelay"
      label="固定リトライ間隔"
      description="指数バックオフではなく固定間隔でリトライ"
      :disabled="!settings.enableAutoRetry"
    />

    <SettingItem
      name="fixedRetryDelaySeconds"
      label="固定リトライ間隔（秒）"
      description="固定間隔リトライの待機時間"
      :value="`${settings.fixedRetryDelaySeconds}秒`"
    >
      <NumberSlider
        v-model="settings.fixedRetryDelaySeconds"
        :min="1"
        :max="60"
        :step="1"
        :disabled="!settings.enableAutoRetry || !settings.useFixedRetryDelay"
      />
    </SettingItem>

    <SettingItem
      name="maxBackoffDelaySeconds"
      label="最大バックオフ間隔（秒）"
      description="指数バックオフの最大待機時間"
      :value="`${settings.maxBackoffDelaySeconds}秒`"
    >
      <NumberSlider
        v-model="settings.maxBackoffDelaySeconds"
        :min="10"
        :max="300"
        :step="10"
        :disabled="!settings.enableAutoRetry || settings.useFixedRetryDelay"
      />
    </SettingItem>

    <template v-if="profile.apiProvider === 'claude'">
      <SettingToggle
        v-model="profile.enableExtendedThinking"
        label="Extended Thinking有効化"
        description="Claudeの拡張思考モード（より深い推論、コスト増）"
      />

      <SettingItem
        v-if="profile.enableExtendedThinking"
        name="thinkingBudget"
        label="思考トークン数"
        description="思考に使用する最大トークン数（1024-10000推奨）"
        :value="`${profile.thinkingBudget ?? 5000}トークン`"
      >
        <NumberSlider
          v-model="profile.thinkingBudget"
          :min="1024"
          :max="10000"
          :step="256"
          :fallback="5000"
        />
      </SettingItem>

      <SettingToggle
        v-model="settings.enableCacheControl"
        label="Cache Control有効化"
        description="プロンプトキャッシュでコスト削減（繰り返し使用時に有効）"
      />

      <template v-if="settings.enableCacheControl">
        <SettingToggle
          v-model="settings.cacheSystemPrompt"
          label="システムプロンプトをキャッシュ"
          description="システムプロンプトをキャッシュしてコスト削減"
        />
        <SettingToggle
          v-model="settings.cacheTools"
          label="ツール定義をキャッシュ"
          description="Function Callingツール定義をキャッシュ"
        />
        <SettingToggle
          v-model="settings.enablePromptCaching"
          label="Prompt Caching有効化"
          description="繰り返しプロンプトの最適化（実験的機能）"
        />
      </template>
    </template>
  </SettingSection>
</template>

<script setup lang="ts">
import SettingItem from '~/components/molecules/page-setting/SettingItem.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import NumberSlider from '~/components/molecules/page-setting/NumberSlider.vue'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import { Input } from '~/components/ui/input'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const { settings, profile } = useSettingsDraft()
</script>
