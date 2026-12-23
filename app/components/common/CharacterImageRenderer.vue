<template>
  <div
    class="bg-muted/75 border-border ms-(--message-image-margin-inline-start,0) me-(--message-image-margin-inline-end,0) flex w-[min(100%,var(--message-image-width,100%))] flex-col gap-1 overflow-hidden rounded-[0.75rem] border"
  >
    <div
      v-if="isLoading"
      class="flex items-center justify-center p-4"
    >
      <Icon
        icon="material-symbols:loading"
        class="text-muted-foreground h-6 w-6 animate-spin"
      />
    </div>
    <img
      v-else-if="image"
      :src="`data:${image.mimeType};base64,${image.base64Data}`"
      :alt="alt ?? fullName"
      :title="fullName"
      class="block h-auto w-full max-w-full rounded-[inherit]"
      loading="lazy"
      decoding="async"
    />
    <div
      v-else
      class="text-muted-foreground flex items-center justify-center p-4"
    >
      <Icon
        icon="material-symbols:image-not-supported"
        class="mr-2 h-5 w-5"
      />
      <span class="text-sm">画像が見つかりません</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAsyncState } from '@vueuse/core'
import { Icon } from '@iconify/vue'
import { useCharacterImages } from '~/composables/useCharacterImages'

const { characterName, outfitName, expression } = defineProps<{
  characterName: string
  outfitName: string
  expression: string
  alt?: string
}>()

const { getCharacterImageByNames } = useCharacterImages()

const fullName = computed(() => `${characterName} - ${outfitName} - ${expression}`)

// 表示する画像が変わったときは、MarkdownRenderer が key を変えて作り直す
const { state: image, isLoading } = useAsyncState(() => getCharacterImageByNames(characterName, outfitName, expression), null)
</script>
