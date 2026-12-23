<template>
  <OptionSelect
    v-model="model"
    placeholder="モデルを選択"
    :options="modelOptions"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import OptionSelect from '~/components/molecules/page-setting/OptionSelect.vue'
import { useGeminiModelOptions } from '~/composables/useGeminiModelOptions'
import { useSettingsDraft } from '~/composables/useSettingsDraft'

const model = defineModel<string>({ required: true })

const { settings } = useSettingsDraft()
const { modelOptions } = useGeminiModelOptions(computed(() => settings.value.apiKey))
</script>
