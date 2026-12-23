<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="max-w-4xl">
      <DialogHeader>
        <DialogTitle>使用関数設定</DialogTitle>
        <DialogDescription class="sr-only">このチャットセッション中のみ有効な関数設定を変更できます。実際の設定は変更されません。</DialogDescription>
      </DialogHeader>

      <div class="space-y-6">
        <div class="space-y-3">
          <Label class="text-base font-medium">関数呼び出しモード</Label>
          <RadioGroup v-model="functionCallingMode">
            <div class="space-y-2">
              <div
                v-for="mode in MODES"
                :key="mode.value"
                class="flex items-center space-x-2"
              >
                <RadioGroupItem
                  :id="mode.value"
                  :value="mode.value"
                />
                <Label
                  :for="mode.value"
                  class="flex-1 cursor-pointer"
                >
                  <div class="font-medium">{{ mode.label }}</div>
                </Label>
              </div>
            </div>
          </RadioGroup>
        </div>
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <Label class="text-base font-medium">利用するツール（{{ enabledFunctionTools.length }} / {{ toolOptions.length }}）</Label>
            <div class="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                @click="selectAll"
              >
                全選択
              </Button>
              <Button
                variant="outline"
                size="sm"
                @click="clearAll"
              >
                全解除
              </Button>
            </div>
          </div>

          <div class="max-h-[300px] overflow-y-auto rounded-lg border p-4">
            <div class="grid grid-cols-1 gap-4">
              <div
                v-for="tool in toolOptions"
                :key="tool.name"
                class="space-y-2"
              >
                <div class="flex items-start space-x-2">
                  <Checkbox
                    :id="tool.name"
                    :model-value="isSelected(tool.name)"
                    @update:model-value="(value) => setSelected(tool.name, value === true)"
                  />
                  <div class="min-w-0 flex-1">
                    <Label
                      :for="tool.name"
                      class="cursor-pointer text-sm font-medium"
                    >
                      {{ tool.displayName }}
                    </Label>
                    <p class="text-muted-foreground mt-1 text-xs">
                      {{ tool.description }}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          @click="isOpen = false"
        >
          閉じる
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '~/components/ui/dialog'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import { Label } from '~/components/ui/label'
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group'
import { useFunctionToolSelection } from '~/composables/useFunctionToolSelection'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'
import type { SettingsProfileData } from '~/types/settings'

const MODES = [
  { value: 'auto', label: 'AUTO（自動）' },
  { value: 'any', label: 'ANY（強制関数呼び出し）' },
  { value: 'none', label: 'NONE' },
]

const isOpen = defineModel<boolean>('open', { required: true })
const profilesStore = useSettingsProfilesStore()

const useTemporarySetting = <K extends keyof SettingsProfileData>(key: K) =>
  computed({
    get: () => profilesStore.activeProfileSettingsWithTemporary[key],
    set: (value) => {
      if (profilesStore.activeProfile) profilesStore.updateTemporarySetting(key, value)
    },
  })

const functionCallingMode = useTemporarySetting('functionCallingMode')
const enabledFunctionTools = useTemporarySetting('enabledFunctionTools')
const { toolOptions, isSelected, setSelected, selectAll, clearAll } = useFunctionToolSelection(enabledFunctionTools)
</script>
