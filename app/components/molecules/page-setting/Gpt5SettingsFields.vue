<template>
  <div class="md:col-span-2">
    <div class="bg-muted border-border rounded-lg border p-4">
      <h4 class="text-foreground mb-3 text-sm font-medium">GPT-5 モデル設定</h4>
      <div class="space-y-4">
        <SettingItem
          name="reasoningEffort"
          label="Reasoning Effort"
          description="推論の深さ (minimal: 最速, low: バランス, medium: 深い, high: 最高品質)"
        >
          <OptionSelect
            v-model="effort"
            placeholder="推論レベルを選択"
            :options="EFFORT_OPTIONS"
          />
        </SettingItem>
        <SettingItem
          name="textVerbosity"
          label="Text Verbosity"
          description="応答の詳細度 (low: 簡潔, medium: 適度, high: 詳細)"
        >
          <OptionSelect
            v-model="verbosity"
            placeholder="詳細度を選択"
            :options="VERBOSITY_OPTIONS"
          />
        </SettingItem>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import SettingItem from '~/components/molecules/page-setting/SettingItem.vue'
import { computed } from 'vue'
import OptionSelect from '~/components/molecules/page-setting/OptionSelect.vue'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const EFFORT_OPTIONS = [
  { value: 'minimal', label: 'Minimal (最速)' },
  { value: 'low', label: 'Low (バランス)' },
  { value: 'medium', label: 'Medium (深い)' },
  { value: 'high', label: 'High (最高品質)' },
] as const

const VERBOSITY_OPTIONS = [
  { value: 'low', label: 'Low (簡潔)' },
  { value: 'medium', label: 'Medium (適度)' },
  { value: 'high', label: 'High (詳細)' },
] as const

const { profile } = useSettingsDraft()

const effort = computed({
  get: () => profile.value.openaiModelSettings?.reasoning?.effort ?? 'low',
  set: (value) => {
    const current = profile.value.openaiModelSettings
    profile.value.openaiModelSettings = { ...current, reasoning: { ...current?.reasoning, effort: value } }
  },
})

const verbosity = computed({
  get: () => profile.value.openaiModelSettings?.text?.verbosity ?? 'low',
  set: (value) => {
    const current = profile.value.openaiModelSettings
    profile.value.openaiModelSettings = { ...current, text: { ...current?.text, verbosity: value } }
  },
})
</script>
