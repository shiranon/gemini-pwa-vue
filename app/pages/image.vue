<template>
  <div class="mx-auto w-full max-w-5xl flex-1 items-center justify-between px-4">
    <div class="bg-card text-card-foreground mb-6 rounded-lg p-4 shadow-sm md:p-6">
      <h1 class="text-foreground text-2xl font-bold">画像管理</h1>
    </div>

    <Tabs
      default-value="characters"
      class="w-full"
    >
      <TabsList class="mb-6 grid w-full grid-cols-2">
        <TabsTrigger value="characters"> キャラクター画像 </TabsTrigger>
        <TabsTrigger value="backgrounds"> 背景画像 </TabsTrigger>
      </TabsList>

      <CharacterImageTab />
      <BackgroundImageTab />
    </Tabs>
  </div>
</template>

<script setup lang="ts">
import BackgroundImageTab from '~/components/organisms/page-image/BackgroundImageTab.vue'
import CharacterImageTab from '~/components/organisms/page-image/CharacterImageTab.vue'
import { Tabs, TabsList, TabsTrigger } from '~/components/ui/tabs'

definePageMeta({
  title: '画像管理',
  description: 'キャラクター画像と背景画像の管理ページ',
})
</script>
