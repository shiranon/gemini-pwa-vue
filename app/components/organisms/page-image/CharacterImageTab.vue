<template>
  <TabsContent value="characters">
    <LoadState
      :is-loading="isLoading"
      :error="error"
    >
      <div>
        <div class="mb-4 flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            @click="toggleSelectMode"
          >
            <Icon
              :icon="isSelectMode ? 'material-symbols:close' : 'material-symbols:checklist'"
              class="mr-1 h-4 w-4"
            />
            {{ isSelectMode ? '選択解除' : '選択' }}
          </Button>
          <template v-if="isSelectMode">
            <Button
              variant="ghost"
              size="sm"
              @click="selectAll"
            >
              <Icon
                icon="material-symbols:select-all"
                class="mr-1 h-4 w-4"
              />
              全選択
            </Button>
            <Button
              variant="ghost"
              size="sm"
              @click="clearSelection"
            >
              <Icon
                icon="material-symbols:clear-all"
                class="mr-1 h-4 w-4"
              />
              選択解除
            </Button>
            <Button
              v-if="selectedIds.size > 0"
              variant="destructive"
              size="sm"
              @click="confirmDeleteSelected"
            >
              <Icon
                icon="material-symbols:delete"
                class="mr-1 h-4 w-4"
              />
              選択削除 ({{ selectedIds.size }})
            </Button>
          </template>
        </div>

        <div class="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <!-- キャラクター追加カード -->
          <div
            v-if="!isSelectMode"
            class="border-border bg-card hover:bg-muted/50 cursor-pointer rounded-xl border border-dashed p-6 transition-all duration-200 hover:shadow-md"
            @click="isCreateOpen = true"
          >
            <div class="flex flex-col items-center text-center">
              <div class="border-border bg-muted/50 mb-4 flex h-20 w-20 items-center justify-center rounded-full border border-dashed sm:h-24 sm:w-24">
                <Icon
                  icon="material-symbols:person-add"
                  class="text-muted-foreground h-8 w-8 sm:h-10 sm:w-10"
                />
              </div>
              <h3 class="mb-2 text-lg font-semibold">キャラクターを追加</h3>
              <p class="text-muted-foreground text-sm">キャラクター画像を追加できます</p>
            </div>
          </div>

          <CharacterCard
            v-for="character in characters"
            :key="character.id"
            :character="character"
            :selectable="isSelectMode"
            :selected="selectedIds.has(character.id)"
            @select="isSelectMode ? toggleSelection(character.id) : (openedCharacter = character)"
            @edit="editingCharacter = character"
            @delete="confirmDelete(character)"
          />
        </div>
      </div>
    </LoadState>
  </TabsContent>

  <CharacterCreateModal
    v-model:open="isCreateOpen"
    @created="loadCharacters"
  />
  <CharacterEditModal
    v-model="editingCharacter"
    @updated="loadCharacters"
  />
  <OutfitListModal
    v-if="openedCharacter"
    :character="openedCharacter"
    @close="openedCharacter = null"
  />
  <ConfirmDialog
    v-model="isConfirmOpen"
    :title="confirmTitle"
    :message="confirmMessage"
    @confirm="answerConfirm(true)"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Icon } from '@iconify/vue'
import ConfirmDialog from '~/components/molecules/dialogs/ConfirmDialog.vue'
import LoadState from '~/components/molecules/page-image/LoadState.vue'
import CharacterCard from '~/components/organisms/page-image/CharacterCard.vue'
import CharacterCreateModal from '~/components/organisms/page-image/CharacterCreateModal.vue'
import CharacterEditModal from '~/components/organisms/page-image/CharacterEditModal.vue'
import OutfitListModal from '~/components/organisms/page-image/OutfitListModal.vue'
import { Button } from '~/components/ui/button'
import { TabsContent } from '~/components/ui/tabs'
import { useCharacterList } from '~/composables/useCharacterList'
import { useConfirmDialog } from '~/composables/useConfirmDialog'
import type { CharacterRecord } from '~/types/database'

const { isConfirmOpen, confirmTitle, confirmMessage, showConfirm, answerConfirm } = useConfirmDialog()
const { characters, isLoading, error, loadCharacters, confirmDelete, isSelectMode, toggleSelectMode, selectedIds, toggleSelection, selectAll, clearSelection, confirmDeleteSelected } =
  useCharacterList(showConfirm)

const isCreateOpen = ref(false)
const editingCharacter = ref<CharacterRecord | null>(null)
/** 衣装と画像の一覧を開いているキャラクター */
const openedCharacter = ref<CharacterRecord | null>(null)
</script>
