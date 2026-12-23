<template>
  <SettingSection
    title="toolConfig設定"
    description="AI関数呼び出し機能の設定"
    single-column
    :default-open="false"
  >
    <div class="flex flex-col gap-4">
      <SettingToggle
        v-if="profile.apiProvider === 'gemini'"
        v-model="profile.geminiEnableGrounding"
        label="Google Search"
        description="Google Searchによる情報取得を有効化(Gemini APIのみ)"
      />
      <SettingToggle
        v-model="profile.geminiEnableFunctionCalling"
        label="Function Calling"
        description="AI関数呼び出し機能"
      />

      <div class="mt-4 space-y-3">
        <div class="border-border text-muted-foreground border-t-1 pt-2 text-xs">関数呼び出しモード</div>

        <div class="flex flex-col gap-2">
          <label
            v-for="mode in MODES"
            :key="mode.value"
            class="flex cursor-pointer items-center space-x-3"
          >
            <input
              v-model="profile.functionCallingMode"
              type="radio"
              name="functionCallingMode"
              :value="mode.value"
              class="text-primary focus:ring-primary h-4 w-4 border-gray-300"
            />
            <div class="flex-1">
              <div class="text-sm font-medium">{{ mode.label }}</div>
              <div class="text-muted-foreground text-xs">{{ mode.description }}</div>
            </div>
          </label>
        </div>
      </div>

      <div class="mt-2 space-y-3">
        <div
          v-if="toolOptions.length > 0"
          class="border-border text-muted-foreground border-t-1 pt-2 text-xs"
        >
          利用するツールを選択（{{ profile.enabledFunctionTools.length }} / {{ toolOptions.length }}）
        </div>

        <div
          v-if="toolOptions.length > 0"
          class="grid grid-cols-1 items-start gap-4 px-2 md:grid-cols-2 md:gap-8"
        >
          <SettingToggle
            v-for="tool in toolOptions"
            :key="tool.name"
            :model-value="isSelected(tool.name)"
            :label="tool.displayName"
            :description="tool.description"
            @update:model-value="(isEnabled) => setSelected(tool.name, isEnabled)"
          >
            <template #help>
              <div
                v-if="tool.tags.length > 0"
                class="flex flex-wrap gap-1"
              >
                <span
                  v-for="tag in tool.tags"
                  :key="`${tool.name}-tag-${tag}`"
                  class="bg-muted text-muted-foreground inline-flex items-center rounded px-2 py-0.5 text-[10px]"
                >
                  {{ tag }}
                </span>
              </div>
              <p
                v-if="tool.argsHint"
                class="mt-1"
              >
                引数ヒント: {{ tool.argsHint }}
              </p>
              <p
                v-if="tool.contextHint"
                class="mt-1"
              >
                コンテキスト: {{ tool.contextHint }}
              </p>
              <p
                v-if="tool.isDisabledByDefault"
                class="text-muted-foreground mt-1 text-[10px]"
              >
                デフォルトでは無効化されています。
              </p>
            </template>
          </SettingToggle>
        </div>

        <p
          v-else
          class="text-muted-foreground text-xs"
        >
          利用可能なFunction Callingツールが登録されていません。
        </p>

        <p
          v-if="!settings.geminiEnableFunctionCalling"
          class="text-muted-foreground text-xs"
        >
          Function Callingを有効化すると、選択したツールのみがGeminiへ公開されます。
        </p>
      </div>
    </div>
  </SettingSection>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import { useFunctionToolSelection } from '~/composables/useFunctionToolSelection'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const MODES = [
  { value: 'auto', label: 'AUTO（自動）', description: 'モデルが関数呼び出しか、自然言語応答かを自動で決定します。' },
  { value: 'any', label: 'ANY（強制関数呼び出し）', description: '必ず関数呼び出しを行います。' },
  { value: 'none', label: 'NONE', description: '関数を呼び出しません。' },
]

const { settings, profile } = useSettingsDraft()

const enabledFunctionTools = computed({
  get: () => profile.value.enabledFunctionTools,
  set: (names) => {
    profile.value.enabledFunctionTools = names
  },
})
const { toolOptions, isSelected, setSelected } = useFunctionToolSelection(enabledFunctionTools)
</script>
