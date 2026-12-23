<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span class="text-muted-foreground w-32 text-sm">横幅 (%)</span>
      <Slider
        :model-value="[settings.messageImageWidthPercent ?? WIDTH_RANGE.max]"
        :min="WIDTH_RANGE.min"
        :max="WIDTH_RANGE.max"
        :step="1"
        class="flex-1"
        @update:model-value="(values) => updateWidth(values?.[0])"
      />
      <Input
        :model-value="settings.messageImageWidthPercent ?? ''"
        type="number"
        class="w-24"
        :min="WIDTH_RANGE.min"
        :max="WIDTH_RANGE.max"
        placeholder="100"
        @update:model-value="updateWidth"
      />
    </div>
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
      <span class="text-muted-foreground w-32 text-sm">配置</span>
      <RadioGroup
        v-model="settings.messageImageJustify"
        class="grid gap-2 sm:flex sm:items-center sm:gap-3"
      >
        <label
          v-for="option in JUSTIFY_OPTIONS"
          :key="option.value"
          class="border-border text-foreground hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-ring/40 inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-[color,box-shadow,border-color] focus-visible:ring-[3px] focus-visible:outline-none"
          :class="{ 'border-primary bg-primary/5 text-primary': settings.messageImageJustify === option.value }"
        >
          <RadioGroupItem :value="option.value" />
          <span>{{ option.label }}</span>
        </label>
      </RadioGroup>
    </div>
    <p class="text-muted-foreground text-xs">幅はメッセージ幅に対する割合です。配置は左寄せ・中央・右寄せから選べます。</p>
  </div>
</template>

<script setup lang="ts">
import { Input } from '~/components/ui/input'
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group'
import { Slider } from '~/components/ui/slider'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { clampInput } from '~/lib/calc'

const WIDTH_RANGE = { min: 10, max: 100 }

const JUSTIFY_OPTIONS = [
  { value: 'start', label: '左寄せ' },
  { value: 'center', label: '中央' },
  { value: 'end', label: '右寄せ' },
]

const { settings } = useSettingsDraft()

/** 空欄は「指定なし」として扱う */
const updateWidth = (input: string | number | undefined) => {
  settings.value.messageImageWidthPercent = clampInput(input, WIDTH_RANGE)
}
</script>
