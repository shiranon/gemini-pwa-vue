<template>
  <div
    class="flex gap-2"
    :class="inline ? 'justify-end' : 'flex-col sm:flex-row sm:justify-end'"
  >
    <Button
      type="button"
      variant="outline"
      :class="{ 'w-full sm:w-auto': !inline }"
      :disabled="isBusy"
      @click="emit('cancel')"
    >
      キャンセル
    </Button>
    <Button
      type="submit"
      :class="{ 'w-full sm:w-auto': !inline }"
      :disabled="disabled || isBusy"
    >
      <BusyIcon
        v-if="icon || isBusy"
        :icon="icon"
        :is-busy="isBusy"
      />
      <slot />
    </Button>
  </div>
</template>

<script setup lang="ts">
import BusyIcon from '~/components/molecules/page-image/BusyIcon.vue'
import { Button } from '~/components/ui/button'

withDefaults(
  defineProps<{
    isBusy: boolean
    /** 入力が足りず送信できない */
    disabled?: boolean
    icon?: string
    /** 狭い画面でも縦に積まない */
    inline?: boolean
  }>(),
  { icon: '' }
)

const emit = defineEmits<{ cancel: [] }>()
</script>
