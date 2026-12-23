<template>
  <SettingSection
    title="画像最適化設定"
    description="画像の自動圧縮とWebP変換でストレージ効率を向上"
    :default-open="false"
  >
    <SettingToggle
      v-model="settings.enableImageOptimization"
      label="画像最適化"
      description="アップロード時に画像を自動で最適化します（リサイズ・圧縮・WebP変換）"
    />

    <template v-if="settings.enableImageOptimization">
      <SettingBlock
        title="最大解像度"
        description="画像の最大サイズを制限します（1920x1080推奨）"
      >
        <div class="grid grid-cols-2 gap-4">
          <div
            v-for="size in SIZE_FIELDS"
            :key="size.key"
            class="space-y-2"
          >
            <label class="text-sm font-medium">{{ size.label }}</label>
            <Input
              :model-value="settings[size.key]"
              type="number"
              min="100"
              max="4096"
              step="10"
              @update:model-value="(value) => (settings[size.key] = clamp(Number(value), 100, 4096))"
            />
          </div>
        </div>
      </SettingBlock>

      <SettingBlock
        title="圧縮品質"
        description="WebPに変換しない場合の圧縮品質を設定します（高いほど画質が良く、ファイルサイズが大きくなります）"
      >
        <PercentSlider
          v-model="settings.compressionQuality"
          :min="0.1"
          :max="1"
        />
      </SettingBlock>

      <SettingToggle
        v-model="settings.enableWebPConversion"
        label="WebP変換"
        description="画像をWebP形式に自動変換します（ファイルサイズを大幅に削減）"
      />

      <SettingBlock
        v-if="settings.enableWebPConversion"
        title="WebP品質"
        description="WebP変換時の品質を設定します"
      >
        <PercentSlider
          v-model="settings.webpQuality"
          :min="0.1"
          :max="1"
        />
      </SettingBlock>

      <!-- 最適化効果の説明 -->
      <div class="border-border bg-muted/50 rounded-lg border p-4">
        <div class="flex items-start gap-3">
          <Icon
            icon="material-symbols:info"
            class="mt-0.5 h-5 w-5 text-blue-500"
          />
          <div class="space-y-2">
            <h4 class="text-sm font-medium">最適化効果</h4>
            <ul class="text-muted-foreground space-y-1 text-sm">
              <li>• Base64エンコーディングによる33%のサイズ増加を考慮</li>
              <li>• 自動リサイズでストレージ使用量を削減</li>
              <li>• WebP変換でさらに20-50%のサイズ削減</li>
              <li>• IndexedDBストレージクォータの効率的な利用</li>
            </ul>
          </div>
        </div>
      </div>
    </template>
  </SettingSection>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import PercentSlider from '~/components/molecules/page-setting/PercentSlider.vue'
import SettingBlock from '~/components/molecules/page-setting/SettingBlock.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import { Input } from '~/components/ui/input'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { clamp } from '~/lib/calc'

const SIZE_FIELDS = [
  { key: 'maxImageWidth', label: '幅 (px)' },
  { key: 'maxImageHeight', label: '高さ (px)' },
] as const

const { settings } = useSettingsDraft()
</script>
