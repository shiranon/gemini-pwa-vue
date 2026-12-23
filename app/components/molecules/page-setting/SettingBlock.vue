<template>
  <div class="space-y-2">
    <div
      v-if="label"
      class="flex items-center gap-2"
    >
      <Button
        v-if="collapsible"
        type="button"
        variant="ghost"
        size="icon"
        class="text-muted-foreground hover:text-foreground"
        :aria-expanded="isOpen"
        :aria-label="isOpen ? 'Collapse setting' : 'Expand setting'"
        @click="toggle"
      >
        <ChevronDown
          class="h-4 w-4 transition-transform duration-200"
          :class="isOpen ? 'rotate-0' : '-rotate-90'"
        />
      </Button>
      <label
        class="text-foreground text-sm leading-none font-medium"
        :class="{ 'cursor-pointer': collapsible }"
        @click="toggle"
      >
        {{ label }}
      </label>
    </div>

    <div v-show="!collapsible || isOpen">
      <slot />
    </div>

    <p
      v-if="description"
      class="text-muted-foreground text-sm"
    >
      {{ description }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { Button } from '~/components/ui/button'

defineProps<{
  label?: string
  description?: string
  /** 折りたたむ。最初は閉じている */
  collapsible?: boolean
}>()

const isOpen = ref(false)

const toggle = () => {
  isOpen.value = !isOpen.value
}
</script>
