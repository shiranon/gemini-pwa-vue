<template>
  <Dialog v-model:open="isOpen">
    <DialogContent class="max-w-lg">
      <DialogHeader>
        <DialogTitle class="flex items-center gap-2">
          {{ isEditMode ? 'プロファイルを編集' : '新規プロファイルの作成' }}
        </DialogTitle>
        <DialogDescription class="text-muted-foreground mt-2">
          {{
            isEditMode
              ? 'プロファイルの名前と説明を変更できます。設定内容は変更されません。'
              : '新しい設定プロファイルを作成します。現在の設定をベースにするか、デフォルト設定から始めるかを選択できます。'
          }}
        </DialogDescription>
      </DialogHeader>

      <div class="space-y-6">
        <div class="space-y-3">
          <Label
            for="profile-name"
            class="text-sm font-medium"
          >
            プロファイル名 <span class="text-destructive">*</span>
          </Label>
          <Input
            id="profile-name"
            v-model="name"
            placeholder="例: 雑談、TRPGゲームマスター"
            class="bg-background"
            :class="{ 'border-destructive/50': !name.trim() }"
          />
        </div>

        <div class="space-y-3">
          <Label
            for="profile-description"
            class="text-sm font-medium"
          >
            説明（オプション）
          </Label>
          <Textarea
            id="profile-description"
            v-model="description"
            placeholder="このプロファイルの用途や特徴を記載してください"
            rows="3"
            class="bg-background resize-none"
          />
        </div>

        <div
          v-if="!isEditMode"
          class="space-y-3"
        >
          <Label class="text-sm font-medium">設定の初期値</Label>
          <div class="bg-muted/30 space-y-3 rounded-lg border p-4">
            <div class="flex items-start space-x-3">
              <Checkbox
                id="copy-current"
                v-model="copyCurrentSettings"
              />
              <div class="space-y-1">
                <Label
                  for="copy-current"
                  class="cursor-pointer text-sm font-medium"
                >
                  現在の設定をコピーする
                </Label>
                <p class="text-muted-foreground text-xs">現在使用中の設定（モデル、システムプロンプトなど）をこのプロファイルにコピーします</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <DialogFooter class="gap-2">
        <Button
          variant="outline"
          @click="isOpen = false"
        >
          <Icon
            icon="material-symbols:close"
            class="mr-2 h-4 w-4"
          />
          キャンセル
        </Button>
        <Button
          :disabled="!name.trim()"
          @click="save"
        >
          <Icon
            :icon="isEditMode ? 'material-symbols:save' : 'material-symbols:add'"
            class="mr-2 h-4 w-4"
          />
          {{ isEditMode ? '更新する' : '作成する' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Icon } from '@iconify/vue'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Textarea } from '~/components/ui/textarea'
import { Label } from '~/components/ui/label'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import type { SettingsProfile } from '~/types/settings'

const props = defineProps<{
  /** 編集するプロファイル */
  profile: SettingsProfile | null
}>()

const emit = defineEmits<{
  save: [data: { name: string; description: string; copyCurrentSettings: boolean }]
}>()

/** 開くときの用途。null なら閉じている */
const mode = defineModel<'create' | 'edit' | null>({ required: true })

const isOpen = computed({
  get: () => mode.value !== null,
  set: (value) => {
    if (!value) mode.value = null
  },
})

const isEditMode = ref(false)
const name = ref('')
const description = ref('')
const copyCurrentSettings = ref(false)

watch(mode, (openedMode) => {
  // 閉じるアニメーションの間は、直前の内容を表示したままにする
  if (!openedMode) return
  isEditMode.value = openedMode === 'edit'
  name.value = isEditMode.value ? (props.profile?.name ?? '') : ''
  description.value = isEditMode.value ? (props.profile?.description ?? '') : ''
  copyCurrentSettings.value = false
})

const save = () => {
  emit('save', { name: name.value.trim(), description: description.value.trim(), copyCurrentSettings: copyCurrentSettings.value })
  isOpen.value = false
}
</script>
