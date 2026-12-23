<template>
  <SettingSection
    title="API設定"
    :description="API_DESCRIPTIONS[profile.apiProvider]"
  >
    <SettingItem
      name="apiProvider"
      label="APIプロバイダー"
      description="使用するAI APIを選択"
    >
      <OptionSelect
        v-model="profile.apiProvider"
        placeholder="プロバイダーを選択"
        :options="PROVIDER_OPTIONS"
      />
    </SettingItem>

    <SettingItem
      v-if="profile.apiProvider === 'gemini'"
      name="apiKey"
      label="Gemini APIキー"
      required
    >
      <ApiKeyInput
        v-model="settings.apiKey"
        prefix="AIzaSy"
      />
    </SettingItem>
    <SettingItem
      v-if="profile.apiProvider === 'openai'"
      name="openaiApiKey"
      label="OpenAI APIキー"
      required
    >
      <ApiKeyInput
        v-model="settings.openaiApiKey"
        prefix="sk-"
      />
    </SettingItem>
    <SettingItem
      v-if="profile.apiProvider === 'claude'"
      name="claudeApiKey"
      label="Claude APIキー"
      required
    >
      <ApiKeyInput
        v-model="settings.claudeApiKey"
        prefix="sk-ant-"
      />
    </SettingItem>

    <template v-if="profile.apiProvider === 'ollama'">
      <SettingItem
        name="ollamaBaseUrl"
        label="Ollama ベースURL"
        description="OllamaサーバーのURL"
      >
        <div class="flex gap-2">
          <Input
            v-model="ollamaBaseUrl"
            type="text"
            :placeholder="DEFAULT_SETTINGS.ollamaBaseUrl"
            class="flex-1"
          />
          <Button
            variant="outline"
            size="sm"
            :disabled="isLoadingOllama"
            @click="testOllamaConnection"
          >
            {{ isLoadingOllama ? '接続中...' : '接続テスト' }}
          </Button>
        </div>
        <p
          v-if="connectionError"
          class="text-destructive mt-1 text-xs"
        >
          {{ connectionError }}
        </p>
        <p
          v-else-if="ollamaOptions.length > 0"
          class="text-muted-foreground mt-1 text-xs"
        >
          {{ ollamaOptions.length }}個のモデルが見つかりました
        </p>
      </SettingItem>

      <SettingItem
        name="ollamaApiKey"
        label="APIキー (任意)"
        description="認証が必要な場合のみ"
      >
        <Input
          v-model="settings.ollamaApiKey"
          type="password"
          placeholder="不要な場合は空欄"
        />
      </SettingItem>
    </template>

    <SettingItem
      name="modelName"
      label="モデル名"
    >
      <OptionSelect
        v-model="profile.modelName"
        placeholder="モデルを選択"
        :options="modelOptions"
      />
    </SettingItem>

    <SettingItem
      name="systemPrompt"
      label="システムプロンプト"
      description="AIの役割や振る舞いを定義します"
      class="md:col-span-2"
    >
      <Textarea
        v-model="profile.systemPrompt"
        placeholder="あなたはTRPGのゲームマスターです..."
        :rows="6"
      />
    </SettingItem>
  </SettingSection>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ApiKeyInput from '~/components/molecules/page-setting/ApiKeyInput.vue'
import SettingItem from '~/components/molecules/page-setting/SettingItem.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import OptionSelect from '~/components/molecules/page-setting/OptionSelect.vue'
import { Textarea } from '~/components/ui/textarea'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { useClaudeModelOptions } from '~/composables/useClaudeModelOptions'
import { useGeminiModelOptions } from '~/composables/useGeminiModelOptions'
import { useOllamaModelOptions } from '~/composables/useOllamaModelOptions'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { DEFAULT_SETTINGS, type ApiProvider } from '~/types/settings'

const PROVIDER_OPTIONS: { value: ApiProvider; label: string }[] = [
  { value: 'gemini', label: 'Google Gemini' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'claude', label: 'Anthropic Claude' },
  { value: 'ollama', label: 'Ollama (Local)' },
]

const API_DESCRIPTIONS: Record<ApiProvider, string> = {
  gemini: 'Gemini APIの接続設定',
  claude: 'Claude APIの接続設定',
  openai: 'OpenAI APIの接続設定',
  ollama: 'Ollama (ローカルLLM) の接続設定',
}

const OPENAI_MODEL_OPTIONS = [
  // GPT-5 Series (最新)
  { value: 'gpt-5.4', label: 'GPT-5.4' },
  { value: 'gpt-5.4-pro', label: 'GPT-5.4 Pro' },
  { value: 'gpt-5-mini', label: 'GPT-5 Mini' },
  { value: 'gpt-5-nano', label: 'GPT-5 Nano' },
  { value: 'gpt-5', label: 'GPT-5' },
  // Reasoning Models
  { value: 'o3', label: 'o3' },
  { value: 'o3-pro', label: 'o3 Pro' },
  { value: 'o4-mini', label: 'o4 Mini' },
  // GPT-4 Series
  { value: 'gpt-4.1', label: 'GPT-4.1' },
  { value: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
  { value: 'gpt-4.1-nano', label: 'GPT-4.1 Nano' },
  { value: 'gpt-4o', label: 'GPT-4o' },
  { value: 'gpt-4o-mini', label: 'GPT-4o Mini' },
]

const { settings, profile } = useSettingsDraft()

/** 空欄にしたら標準のURLに戻す */
const ollamaBaseUrl = computed({
  get: () => settings.value.ollamaBaseUrl || DEFAULT_SETTINGS.ollamaBaseUrl,
  set: (url) => {
    settings.value.ollamaBaseUrl = url || DEFAULT_SETTINGS.ollamaBaseUrl
  },
})

const { modelOptions: geminiOptions } = useGeminiModelOptions(computed(() => settings.value.apiKey))
const { modelOptions: claudeOptions } = useClaudeModelOptions(computed(() => settings.value.claudeApiKey))
const { modelOptions: ollamaOptions, loadingModels: isLoadingOllama, connectionError, fetchModels: testOllamaConnection } = useOllamaModelOptions(computed(() => settings.value.ollamaBaseUrl))

const modelOptions = computed(
  () =>
    ({
      gemini: geminiOptions.value,
      openai: OPENAI_MODEL_OPTIONS,
      claude: claudeOptions.value,
      ollama: ollamaOptions.value,
    })[profile.value.apiProvider]
)
</script>
