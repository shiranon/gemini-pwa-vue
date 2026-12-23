<template>
  <div class="mx-auto mb-8 w-full max-w-5xl flex-1 items-center justify-between px-2">
    <SettingsHeader />
    <ProfileSettingSection class="mt-4" />

    <Form
      :validation-schema="formSchema"
      :initial-values="settings"
      @submit="saveSettings"
    >
      <div class="mt-4 space-y-6">
        <ApiSettingsSection />
        <PerformanceSettingsSection />
        <FeatureSettingsSection />
        <AdvancedSettingsSection />
        <DummyPromptSettingsSection />
        <ThemeSettingsSection />
        <FunctionCallingSettingsSection />
        <UiSettingsSection />
        <AvatarSettingsSection />
        <BackgroundImageSettingsSection />
        <ImageOptimizationSettingsSection />
        <template v-if="profile.apiProvider !== 'ollama'">
          <ProofreadingSettingsSection />
          <SummarySettingsSection />
          <ThoughtTranslationSettingsSection />
        </template>

        <div
          v-if="settingsStore.lastSavedAt"
          class="border-border bg-muted text-foreground rounded-lg border p-4"
        >
          <div class="text-muted-foreground flex items-center gap-2 text-sm">
            <Icon
              icon="material-symbols:check"
              class="text-primary h-4 w-4"
            />
            最終保存: {{ new Date(settingsStore.lastSavedAt).toLocaleString('ja-JP') }}
          </div>
        </div>
      </div>
    </Form>

    <AlertDialog
      v-model="isAlertOpen"
      :title="alert.title"
      :message="alert.message"
    />

    <ConfirmDialog
      v-model="isConfirmOpen"
      :title="confirmation.title"
      :message="confirmation.message"
      @confirm="answerConfirm(true)"
      @cancel="answerConfirm(false)"
    />
  </div>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { toTypedSchema } from '@vee-validate/zod'
import { Form } from 'vee-validate'
import AlertDialog from '~/components/molecules/dialogs/AlertDialog.vue'
import ConfirmDialog from '~/components/molecules/dialogs/ConfirmDialog.vue'
import SettingsHeader from '~/components/molecules/page-setting/SettingsHeader.vue'
import AdvancedSettingsSection from '~/components/organisms/page-setting/AdvancedSettingsSection.vue'
import ApiSettingsSection from '~/components/organisms/page-setting/ApiSettingsSection.vue'
import AvatarSettingsSection from '~/components/organisms/page-setting/AvatarSettingsSection.vue'
import BackgroundImageSettingsSection from '~/components/organisms/page-setting/BackgroundImageSettingsSection.vue'
import DummyPromptSettingsSection from '~/components/organisms/page-setting/DummyPromptSettingsSection.vue'
import FeatureSettingsSection from '~/components/organisms/page-setting/FeatureSettingsSection.vue'
import FunctionCallingSettingsSection from '~/components/organisms/page-setting/FunctionCallingSettingsSection.vue'
import ImageOptimizationSettingsSection from '~/components/organisms/page-setting/ImageOptimizationSettingsSection.vue'
import PerformanceSettingsSection from '~/components/organisms/page-setting/PerformanceSettingsSection.vue'
import ProfileSettingSection from '~/components/organisms/page-setting/ProfileSettingSection.vue'
import ProofreadingSettingsSection from '~/components/organisms/page-setting/ProofreadingSettingsSection.vue'
import SummarySettingsSection from '~/components/organisms/page-setting/SummarySettingsSection.vue'
import ThemeSettingsSection from '~/components/organisms/page-setting/ThemeSettingsSection.vue'
import ThoughtTranslationSettingsSection from '~/components/organisms/page-setting/ThoughtTranslationSettingsSection.vue'
import UiSettingsSection from '~/components/organisms/page-setting/UiSettingsSection.vue'
import { provideSettingsDialogs } from '~/composables/useSettingsDialogs'
import { provideSettingsDraft } from '~/composables/useSettingsDraft'
import { settingsFormSchema } from '~/lib/validation'
import { useSettingsStore } from '~/stores/settings'

const { alert, isAlertOpen, confirmation, isConfirmOpen, answerConfirm, ...dialogs } = provideSettingsDialogs()
const { settings, profile, saveSettings } = provideSettingsDraft(dialogs)
const settingsStore = useSettingsStore()
const formSchema = toTypedSchema(settingsFormSchema)
</script>
