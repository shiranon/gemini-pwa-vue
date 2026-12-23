<template>
  <div class="space-y-4">
    <div class="flex flex-wrap gap-3">
      <label
        v-for="mode in MODES"
        :key="mode.value"
        class="flex items-center gap-2"
      >
        <input
          v-model="settings.fontMode"
          type="radio"
          name="fontMode"
          :value="mode.value"
          class="text-primary"
        />
        <span class="text-sm">{{ mode.label }}</span>
      </label>
    </div>

    <Select
      v-if="settings.fontMode === 'preset'"
      :model-value="settings.selectedPreset"
      @update:model-value="selectPreset"
    >
      <SelectTrigger>
        <SelectValue placeholder="フォントプリセットを選択" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem
          v-for="preset in fontPresets"
          :key="preset.value"
          :value="preset.value"
        >
          {{ preset.label }}
        </SelectItem>
      </SelectContent>
    </Select>

    <div
      v-else-if="settings.fontMode === 'system'"
      class="space-y-2"
    >
      <Input
        v-model="settings.systemFontName"
        placeholder='例: "Yu Gothic", "Meiryo"'
        class="w-full"
        @change="applySystemFontName"
      />
      <p class="text-muted-foreground text-xs">端末にインストールされている場合のみ反映。存在しない場合は自動フォールバック。</p>
    </div>

    <div
      v-else
      class="space-y-2"
    >
      <Input
        type="file"
        accept=".woff2,.woff,.ttf,.otf"
        class="w-full"
        @change="uploadFont"
      />
      <p class="text-muted-foreground text-xs">
        対応形式: .woff2, .woff, .ttf, .otf<br />
        著作権/ライセンスにご注意ください。アップロードは端末内処理で完結。
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { AcceptableValue } from 'reka-ui'
import { Input } from '~/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { useSettingsDialogs } from '~/composables/useSettingsDialogs'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { fontSettings } from '~/lib/fontSettings'

const MAX_FONT_SIZE = 10 * 1024 * 1024

const MODES = [
  { value: 'preset', label: 'プリセット' },
  { value: 'system', label: 'システムフォント' },
  { value: 'upload', label: 'アップロード' },
]

const { settings } = useSettingsDraft()
const { showAlert } = useSettingsDialogs()
const { fontPresets, applyPreset, applySystemFont, applyUploadedFont } = fontSettings()

const selectPreset = async (value: AcceptableValue) => {
  if (typeof value !== 'string') return
  const fontFamily = await applyPreset(value)
  if (fontFamily) Object.assign(settings.value, { selectedPreset: value, fontFamily })
}

const applySystemFontName = () => {
  const fontFamily = applySystemFont(settings.value.systemFontName)
  if (fontFamily) settings.value.fontFamily = fontFamily
}

const uploadFont = async (event: Event) => {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return
  const file = input.files?.[0]
  if (!file) return
  if (file.size > MAX_FONT_SIZE) {
    // 同じファイルを選び直せるようにする
    input.value = ''
    showAlert('フォントファイルが大きすぎます。10MB以下のファイルを選択してください。')
    return
  }
  try {
    const { fontStack, fontData } = await applyUploadedFont(file)
    Object.assign(settings.value, { fontFamily: fontStack, uploadedFont: fontData })
  } catch (error) {
    showAlert(error instanceof Error ? error.message : 'ファイルの読み込みに失敗しました')
  }
}
</script>
