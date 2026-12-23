<template>
  <div class="flex-shrink-0">
    <div class="border-border flex flex-wrap gap-2 rounded-lg border p-2">
      <button
        type="button"
        class="border-border bg-muted/50 hover:bg-muted flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors"
        @click="emit('add')"
      >
        <Icon
          icon="material-symbols:add"
          class="h-4 w-4"
        />
        <span class="hidden sm:inline">衣装を追加</span>
      </button>

      <button
        v-for="outfit in outfits"
        :key="outfit.id"
        type="button"
        class="rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors"
        :class="outfit.id === selectedId ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'"
        @click="selectedId = outfit.id"
      >
        {{ outfit.name }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import type { CharacterOutfitRecord } from '~/types/database'

defineProps<{ outfits: CharacterOutfitRecord[] }>()

const emit = defineEmits<{ add: [] }>()

const selectedId = defineModel<string | null>('selectedId', { required: true })
</script>
