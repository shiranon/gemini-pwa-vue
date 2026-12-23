<template>
  <Card>
    <CardHeader>
      <CardTitle class="text-sm">インポートオプション</CardTitle>
      <CardDescription class="text-xs"> インポートするデータを選択してください </CardDescription>
    </CardHeader>

    <CardContent class="space-y-3">
      <Label class="text-sm font-medium">インポートするデータ</Label>
      <div class="space-y-2">
        <template
          v-for="option in OPTIONS"
          :key="option.key"
        >
          <Separator v-if="option.isDangerous" />
          <div class="flex items-center space-x-2">
            <Checkbox
              :id="option.id"
              :model-value="importOptions[option.key]"
              @update:model-value="(checked) => setOption(option.key, checked === true)"
            />
            <Label
              :for="option.id"
              class="cursor-pointer text-sm font-normal"
              :class="option.isDangerous && 'text-destructive'"
            >
              {{ option.label }}
            </Label>
          </div>
        </template>
      </div>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Checkbox } from '~/components/ui/checkbox'
import { Label } from '~/components/ui/label'
import { Separator } from '~/components/ui/separator'
import { useDataPage } from '~/composables/useDataManagement'
import type { ImportOptions } from '~/lib/backup'

const OPTIONS: { key: keyof ImportOptions; id: string; label: string; isDangerous?: boolean }[] = [
  { key: 'importChats', id: 'import-chats', label: 'チャットデータをインポート' },
  { key: 'importSettings', id: 'import-settings', label: '設定をインポート' },
  { key: 'replaceExisting', id: 'replace-existing', label: '既存データを置換（注意）', isDangerous: true },
]

const { importOptions } = useDataPage()

const setOption = (key: keyof ImportOptions, isEnabled: boolean) => {
  importOptions[key] = isEnabled
}
</script>
