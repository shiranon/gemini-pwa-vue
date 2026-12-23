<template>
  <div class="border-border bg-card hover:bg-muted/50 group relative cursor-pointer rounded-xl border p-2 transition-all duration-200 hover:shadow-md">
    <div class="flex flex-col items-center justify-center text-center">
      <div
        class="border-border bg-muted mb-4 flex w-full items-center justify-center overflow-hidden rounded-2xl border"
        :class="{ 'aspect-square': square }"
      >
        <Icon
          v-if="isLoading"
          icon="line-md:loading-alt-loop"
          class="text-muted-foreground size-20 animate-spin sm:size-24"
        />
        <img
          v-else-if="image"
          :src="toDataUrl(image)"
          :alt="name"
          class="h-full w-full object-cover"
        />
        <Icon
          v-else
          :icon="fallbackIcon"
          class="text-muted-foreground size-20 sm:size-24"
        />
      </div>

      <h3 class="mb-2 line-clamp-2 text-lg font-semibold">{{ name }}</h3>

      <div
        v-if="description"
        class="text-muted-foreground line-clamp-3 text-sm"
      >
        {{ description }}
      </div>
    </div>

    <div
      v-if="$slots.actions"
      class="absolute top-2 right-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
    >
      <div class="flex gap-1">
        <slot name="actions" />
      </div>
    </div>

    <slot />
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { toDataUrl } from '~/lib/imageDataUrl'

defineProps<{
  name: string
  description?: string
  image: { mimeType: string; base64Data: string } | null
  isLoading: boolean
  fallbackIcon: string
  /** サムネイルを正方形に切り抜く */
  square?: boolean
}>()
</script>
