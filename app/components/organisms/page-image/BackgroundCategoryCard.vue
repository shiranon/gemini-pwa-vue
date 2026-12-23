<template>
  <ThumbnailCard
    :name="category.name"
    :description="category.description"
    :image="thumbnail"
    :is-loading="isLoadingThumbnail"
    fallback-icon="material-symbols:landscape"
    square
    @click="emit('select')"
  >
    <template #actions>
      <CardActionButton
        icon="material-symbols:edit"
        @click.stop="emit('edit')"
      />
      <CardActionButton
        icon="material-symbols:delete"
        class="text-destructive hover:text-destructive"
        @click.stop="emit('delete')"
      />
    </template>
  </ThumbnailCard>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import CardActionButton from '~/components/molecules/page-image/CardActionButton.vue'
import ThumbnailCard from '~/components/molecules/page-image/ThumbnailCard.vue'
import { useBackgroundImages } from '~/composables/useBackgroundImages'
import type { BackgroundCategoryRecord, BackgroundImageRecord } from '~/types/database'

const props = defineProps<{ category: BackgroundCategoryRecord }>()

const emit = defineEmits<{
  select: []
  edit: []
  delete: []
}>()

const { getCategoryImages } = useBackgroundImages()
const thumbnail = ref<BackgroundImageRecord | null>(null)
const isLoadingThumbnail = ref(true)

onMounted(async () => {
  const images = await getCategoryImages(props.category.id)
  thumbnail.value = images[0] ?? null
  isLoadingThumbnail.value = false
})
</script>
