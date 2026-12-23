<template>
  <div class="border-border/60 bg-card/95 text-card-foreground supports-[backdrop-filter]:bg-card/80 sticky top-18 z-10 rounded-2xl border p-6 shadow-md backdrop-blur">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-foreground text-xl font-bold">設定</h1>

      <div class="flex items-center gap-2">
        <Button
          v-if="isDirty"
          variant="default"
          :disabled="saving"
          @click="save"
        >
          <Icon
            v-if="saving"
            icon="material-symbols:refresh"
            class="h-4 w-4 animate-spin"
          />
          <Icon
            v-else
            icon="material-symbols:save"
            class="h-4 w-4"
          />
        </Button>

        <Button
          variant="secondary"
          @click="resetToDefaults"
        >
          <Icon
            icon="material-symbols:refresh"
            class="h-4 w-4"
          />
        </Button>

        <ProfileSelect
          :profiles="profilesStore.sortedProfiles"
          :selected-profile-id="profilesStore.activeProfileId"
          @update:selected-profile-id="(profileId) => profileId && selectProfile(profileId)"
        >
          <SelectValue
            class="justify-center"
            placeholder="プロファイルを選択"
          >
            <div class="flex items-center gap-2">
              <div
                v-if="activeProfile?.settings.profileImage"
                class="h-6 w-6 flex-shrink-0 overflow-hidden rounded-full"
              >
                <img
                  :src="activeProfile.settings.profileImage"
                  :alt="activeProfile.name"
                  class="h-full w-full object-cover"
                />
              </div>
              <div
                v-else
                class="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-purple-500"
              ></div>
              <span class="truncate">{{ truncateText(activeProfile?.name ?? '', 8) }}</span>
            </div>
          </SelectValue>
        </ProfileSelect>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Icon } from '@iconify/vue'
import { Button } from '~/components/ui/button'
import ProfileSelect from './ProfileSelect.vue'
import { SelectValue } from '~/components/ui/select'
import { useSettingsDraft } from '~/composables/useSettingsDraft'
import { truncateText } from '~/lib/format'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'

const { isDirty, saving, save, resetToDefaults, selectProfile } = useSettingsDraft()
const profilesStore = useSettingsProfilesStore()
const activeProfile = computed(() => profilesStore.activeProfile)
</script>
