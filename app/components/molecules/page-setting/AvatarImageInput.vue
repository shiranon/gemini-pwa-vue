<template>
  <div class="space-y-2">
    <div
      v-if="avatar.imageUrl"
      class="flex items-center gap-4"
    >
      <img
        :src="avatar.imageUrl"
        :alt="alt"
        class="h-16 w-16 rounded-full object-cover"
      />
      <Button
        variant="outline"
        size="sm"
        @click="avatar = {}"
      >
        <Icon
          icon="material-symbols:close"
          class="mr-1 h-4 w-4"
        />
        削除
      </Button>
    </div>
    <Input
      v-else
      type="file"
      accept="image/*"
      @change="upload"
    />
    <p class="text-muted-foreground text-xs">対応形式: PNG, JPG, GIF, WebP</p>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { useAvatarImageUpload } from '~/composables/useImageUpload'
import { useSettingsDialogs } from '~/composables/useSettingsDialogs'
import type { AvatarConfig } from '~/types/settings'

defineProps<{
  alt: string
}>()

const avatar = defineModel<AvatarConfig>({ required: true })
const { handleFileInput, error } = useAvatarImageUpload()
const { showAlert } = useSettingsDialogs()

const upload = async (event: Event) => {
  const imageUrl = await handleFileInput(event)
  if (imageUrl) avatar.value = { imageUrl }
  else if (error.value) showAlert(error.value)
}
</script>
