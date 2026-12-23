<template>
  <SettingSection
    title="背景画像設定"
    description="チャット画面の背景画像や可読性調整を設定"
    single-column
    :default-open="false"
  >
    <SettingBlock label="背景画像">
      <div class="space-y-4">
        <div class="flex items-center gap-3">
          <Input
            :key="inputKey"
            type="file"
            accept="image/*"
            class="w-full"
            @change="uploadImage"
          />
          <Button
            variant="outline"
            :disabled="!settings.backgroundImageDataUrl"
            @click="removeImage"
          >
            画像を削除
          </Button>
        </div>

        <p class="text-muted-foreground text-xs">最大サイズ: {{ Math.round(maxSize / 1024 / 1024) }}MB（端末内処理・保存）</p>

        <BackgroundPreview v-if="settings.backgroundImageDataUrl" />
      </div>
    </SettingBlock>

    <SettingBlock label="オーバーレイの濃さ">
      <PercentSlider
        v-model="settings.overlayOpacity"
        :min="0"
        :max="0.8"
      />
    </SettingBlock>

    <SettingBlock
      label="オーバーレイの色"
      description="オーバーレイの基準色（透過は濃さで調整）"
    >
      <div class="flex items-center gap-3">
        <input
          v-model="overlayColor"
          type="color"
          class="h-9 w-12 cursor-pointer rounded border"
        />
        <Input
          v-model="overlayColor"
          class="w-32"
        />
        <span class="text-muted-foreground text-xs">例: #000000, #334155</span>
      </div>
    </SettingBlock>

    <SettingBlock label="メッセージ不透明度">
      <PercentSlider
        v-model="settings.messageOpacity"
        :min="0.5"
        :max="1"
      />
    </SettingBlock>
  </SettingSection>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import BackgroundPreview from '~/components/molecules/page-setting/BackgroundPreview.vue'
import PercentSlider from '~/components/molecules/page-setting/PercentSlider.vue'
import SettingBlock from '~/components/molecules/page-setting/SettingBlock.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { useBackgroundImageUpload } from '~/composables/useImageUpload'
import { useSettingsDialogs } from '~/composables/useSettingsDialogs'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { normalizeHex } from '~/lib/color'

const { settings } = useSettingsDraft()
const { showAlert } = useSettingsDialogs()
const { handleFileInput, error, maxSize } = useBackgroundImageUpload()

/** 値を変えるとファイル選択欄が作り直され、選択が空になる */
const inputKey = ref(0)

const uploadImage = async (event: Event) => {
  const dataUrl = await handleFileInput(event)
  if (dataUrl) settings.value.backgroundImageDataUrl = dataUrl
  else if (error.value) showAlert(error.value)
}

const removeImage = () => {
  settings.value.backgroundImageDataUrl = null
  inputKey.value++
}

const overlayColor = computed({
  get: () => settings.value.overlayColor,
  set: (color: string | number) => {
    settings.value.overlayColor = normalizeHex(String(color), '#000000')
  },
})
</script>
