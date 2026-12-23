<template>
  <nav class="hidden gap-2 md:flex">
    <Button
      v-for="page in PAGES"
      :key="page.id"
      variant="ghost"
      size="default"
      class="justify-start gap-2"
      :class="{ 'bg-accent text-accent-foreground': currentPage === page.id }"
      @click="navigateTo(page.id)"
    >
      <Icon :icon="page.icon" />
      <span>{{ page.label }}</span>
    </Button>
  </nav>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'
import { PAGES, useNavigation } from '~/composables/useNavigation'

const { currentPage, navigateTo } = useNavigation()
</script>
