<template>
  <Card>
    <CardHeader>
      <div class="flex items-center gap-3">
        <div class="bg-primary/10 text-primary flex h-10 w-10 items-center justify-center rounded-lg">
          <component
            :is="icon"
            class="h-6 w-6"
          />
        </div>
        <div>
          <CardTitle class="text-sm">{{ title }}</CardTitle>
          <CardDescription class="text-xs">{{ subtitle }}</CardDescription>
        </div>
      </div>
    </CardHeader>

    <CardContent class="space-y-4">
      <slot />
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'

defineProps<{
  title: string
  subtitle: string
  icon: Component
}>()
</script>
