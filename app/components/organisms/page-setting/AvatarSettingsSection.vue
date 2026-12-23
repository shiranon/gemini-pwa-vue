<template>
  <SettingSection
    title="アイコン設定"
    description="メッセージアイコンの表示設定とアバター画像"
    single-column
    :default-open="false"
  >
    <div class="space-y-6">
      <SettingToggle
        v-model="settings.avatarEnabled"
        label="アイコン表示"
        description="メッセージにアイコンを表示する"
      />

      <SettingBlock label="アイコンサイズ">
        <SliderNumberField
          v-model="settings.avatarSize"
          :min="10"
          :max="150"
          unit="px"
        />
      </SettingBlock>

      <div class="flex justify-around">
        <SettingBlock label="ユーザーアイコン">
          <AvatarImageInput
            v-model="settings.defaultUserAvatar"
            alt="User avatar"
          />
        </SettingBlock>
        <SettingBlock label="アシスタントアイコン">
          <AvatarImageInput
            v-model="settings.defaultAssistantAvatar"
            alt="Assistant avatar"
          />
        </SettingBlock>
      </div>

      <SettingBlock label="プレビュー">
        <AvatarPreview :avatar-settings="settings" />
      </SettingBlock>
    </div>
  </SettingSection>
</template>

<script setup lang="ts">
import AvatarPreview from '~/components/molecules/page-chat/AvatarPreview.vue'
import AvatarImageInput from '~/components/molecules/page-setting/AvatarImageInput.vue'
import SettingBlock from '~/components/molecules/page-setting/SettingBlock.vue'
import SettingSection from '~/components/molecules/page-setting/SettingSection.vue'
import SettingToggle from '~/components/molecules/page-setting/SettingToggle.vue'
import SliderNumberField from '~/components/molecules/page-setting/SliderNumberField.vue'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const { settings } = useSettingsDraft()
</script>
