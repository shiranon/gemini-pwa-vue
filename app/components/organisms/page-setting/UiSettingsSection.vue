<template>
  <SettingSection
    title="メッセージ表示設定"
    description="フォントとメッセージバブル全体の見た目をまとめて調整"
    single-column
    :default-open="false"
  >
    <div class="space-y-6">
      <SettingBlock
        label="フォントソース"
        collapsible
      >
        <FontSourceFields />
      </SettingBlock>

      <SettingBlock
        label="フォントサイズ (px)"
        collapsible
      >
        <div class="space-y-4">
          <SliderNumberField
            v-model="settings.messageFontSize"
            label="本文"
            :min="12"
            :max="28"
          />
          <SliderNumberField
            v-model="settings.functionCallFontSize"
            label="Function Calling"
            :min="10"
            :max="24"
          />
          <SliderNumberField
            v-model="settings.thoughtFontSize"
            label="思考プロセス"
            :min="10"
            :max="22"
          />
        </div>
      </SettingBlock>

      <SettingBlock
        label="バブル形状"
        collapsible
      >
        <div class="space-y-4">
          <SliderNumberField
            v-model="settings.messageBubbleRadius"
            label="角丸"
            :min="0"
            :max="32"
          />
          <SliderNumberField
            v-model="settings.messageBubblePaddingX"
            label="左右余白"
            :min="8"
            :max="40"
          />
          <SliderNumberField
            v-model="settings.messageBubblePaddingY"
            label="上下余白"
            :min="8"
            :max="32"
          />
        </div>
      </SettingBlock>

      <SettingBlock
        label="画像設定"
        collapsible
      >
        <MessageImageFields />
      </SettingBlock>

      <SettingBlock label="プレビュー">
        <MessageBubblePreview :appearance="toMessageAppearance(settings)" />
      </SettingBlock>
    </div>
  </SettingSection>
</template>

<script setup lang="ts">
import MessageBubblePreview from '~/components/molecules/page-chat/MessageBubblePreview.vue'
import FontSourceFields from '~/components/molecules/page-setting/FontSourceFields.vue'
import MessageImageFields from '~/components/molecules/page-setting/MessageImageFields.vue'
import SettingBlock from '~/components/molecules/page-setting/SettingBlock.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import SliderNumberField from '~/components/molecules/page-setting/SliderNumberField.vue'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { toMessageAppearance } from '~/lib/appearance'

const { settings } = useSettingsDraft()
</script>
