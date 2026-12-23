<template>
  <ThumbnailCard
    :name="character.name"
    :description="character.description"
    :image="thumbnail"
    :is-loading="isLoadingThumbnail"
    fallback-icon="material-symbols:person"
    :class="{ 'ring-primary ring-2': selectable && selected }"
    @click="emit('select')"
  >
    <template
      v-if="!selectable"
      #actions
    >
      <CardActionButton
        icon="material-symbols:content-copy"
        @click.stop="copyPrompt"
      />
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

    <SelectionMark
      v-if="selectable"
      :selected="selected"
      class="absolute top-2 left-2 z-10"
    />

    <!-- コピー完了通知 -->
    <div
      v-if="isCopied"
      class="bg-background/90 absolute inset-0 flex items-center justify-center rounded-xl backdrop-blur-sm transition-opacity duration-200"
    >
      <div class="bg-primary text-primary-foreground flex items-center gap-2 rounded-lg px-4 py-2 shadow-lg">
        <Icon
          icon="material-symbols:check-circle"
          class="h-5 w-5"
        />
        <span class="text-sm font-medium">コピーしました</span>
      </div>
    </div>
  </ThumbnailCard>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Icon } from '@iconify/vue'
import { refAutoReset } from '@vueuse/core'
import CardActionButton from '~/components/molecules/page-image/CardActionButton.vue'
import SelectionMark from '~/components/molecules/page-image/SelectionMark.vue'
import ThumbnailCard from '~/components/molecules/page-image/ThumbnailCard.vue'
import { useCharacterImages } from '~/composables/useCharacterImages'
import { buildCharacterPrompt } from '~/lib/characterPrompt'
import { logger } from '~/lib/logger'
import type { CharacterImageRecord, CharacterRecord } from '~/types/database'

const props = defineProps<{
  character: CharacterRecord
  /** 選択モード。クリックで選択を切り替え、編集・削除のボタンは出さない */
  selectable: boolean
  selected: boolean
}>()

const emit = defineEmits<{
  select: []
  edit: []
  delete: []
}>()

const { getCharacterFirstImage, getOutfits, getCharacterAllExpressions } = useCharacterImages()
const thumbnail = ref<CharacterImageRecord | null>(null)
const isLoadingThumbnail = ref(true)
const isCopied = refAutoReset(false, 1500)

const copyPrompt = async () => {
  const outfits = await getOutfits(props.character.id)
  const images = await getCharacterAllExpressions(props.character.id)
  const prompt = buildCharacterPrompt(
    props.character.name,
    outfits.map((outfit) => outfit.name),
    images.map((image) => image.expression)
  )
  try {
    await navigator.clipboard.writeText(prompt)
    isCopied.value = true
  } catch (error) {
    logger.error('キャラクターテキストのコピーに失敗しました', { component: 'CharacterCard' }, error)
  }
}

onMounted(async () => {
  thumbnail.value = await getCharacterFirstImage(props.character.id)
  isLoadingThumbnail.value = false
})
</script>
