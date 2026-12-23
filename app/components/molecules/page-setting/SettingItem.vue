<template>
  <FormField :name="name">
    <FormItem v-bind="$attrs">
      <FormLabel
        v-if="label"
        :for="name"
        class="w-fit"
      >
        <div class="flex items-center gap-2">
          <span class="text-foreground">{{ label }}</span>
          <span
            v-if="required"
            class="text-destructive"
            >*</span
          >
          <span
            v-if="value"
            class="bg-muted text-muted-foreground rounded px-2 py-0.5 text-xs font-normal"
          >
            {{ value }}
          </span>
        </div>
      </FormLabel>

      <FormControl>
        <div class="relative">
          <slot />
        </div>
      </FormControl>

      <FormDescription v-if="description">
        {{ description }}
      </FormDescription>

      <FormMessage />
    </FormItem>
  </FormField>
</template>

<script setup lang="ts">
import { FormItem, FormLabel, FormControl, FormDescription, FormMessage, FormField } from '~/components/ui/form'

defineOptions({ inheritAttrs: false })

defineProps<{
  /** 検証スキーマの項目名。検証エラーの表示先になる */
  name: string
  label?: string
  description?: string
  required?: boolean
  /** ラベルの横に表示する現在の値 */
  value?: string | number
}>()
</script>
