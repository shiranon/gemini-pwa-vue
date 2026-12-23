<template>
  <SettingSection
    title="テーマ設定"
    description="アプリ全体のカラーパレットをプリセットから選択"
    single-column
    :default-open="false"
  >
    <SettingBlock
      label="テーマプリセット"
      description="選択したテーマがアプリ全体に即時適用されます"
    >
      <RadioGroup
        :model-value="settings.themePreset"
        class="grid gap-4 md:grid-cols-2"
        @update:model-value="selectPreset"
      >
        <label
          v-for="option in presetOptions"
          :key="option.value"
          class="focus-within:ring-ring/50 hover:border-foreground/30 relative flex cursor-pointer flex-col rounded-lg border p-4 transition-colors focus-within:ring-2 focus-within:outline-none"
          :class="settings.themePreset === option.value ? 'border-primary ring-ring/60 ring-2' : 'border-border'"
        >
          <div class="flex items-center justify-between gap-3">
            <div class="flex flex-col">
              <span class="text-sm font-medium">{{ option.label }}</span>
              <span class="text-muted-foreground text-xs">{{ option.description }}</span>
            </div>
            <RadioGroupItem :value="option.value" />
          </div>
          <div class="mt-4 flex items-center gap-2">
            <span
              class="border-border h-8 w-8 rounded-full border"
              :style="{ backgroundColor: option.preview.background }"
              aria-hidden="true"
            />
            <span
              class="border-border h-8 w-8 rounded-full border"
              :style="{ backgroundColor: option.preview.primary }"
              aria-hidden="true"
            />
          </div>
        </label>
      </RadioGroup>
    </SettingBlock>
  </SettingSection>
</template>

<script setup lang="ts">
import type { AcceptableValue } from 'reka-ui'
import SettingBlock from '~/components/molecules/page-setting/SettingBlock.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { applyTheme, getThemeBubbleColors, getThemePresetOptions } from '~/lib/theme'

const presetOptions = getThemePresetOptions()
const { settings } = useSettingsDraft()

const selectPreset = (value: AcceptableValue) => {
  const preset = presetOptions.find((option) => option.value === value)?.value
  if (!preset) return
  const colors = getThemeBubbleColors(preset)
  Object.assign(settings.value, { themePreset: preset, userBubbleColor: colors.user, assistantBubbleColor: colors.assistant })
  applyTheme(preset)
}
</script>
