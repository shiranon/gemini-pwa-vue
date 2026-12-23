<template>
  <nav
    v-show="isOpen"
    class="border-border mx-auto flex w-full max-w-7xl flex-col gap-2 border-t p-4"
  >
    <Button
      v-for="page in PAGES"
      :key="page.id"
      :variant="currentPage === page.id ? 'secondary' : 'ghost'"
      class="flex w-full items-center justify-start gap-3 px-4 py-3 text-left"
      @click="navigate(page.id)"
    >
      <Icon :icon="page.icon" />
      <span>{{ page.label }}</span>
    </Button>
  </nav>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'
import { PAGES, useNavigation, type PageId } from '~/composables/useNavigation'

const isOpen = defineModel<boolean>({ required: true })

const { currentPage, navigateTo } = useNavigation()

const navigate = async (pageId: PageId) => {
  isOpen.value = false
  await navigateTo(pageId)
}
</script>
