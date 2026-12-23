<template>
  <div
    class="mt-4 rounded-lg border p-4"
    :class="result.success > 0 ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'"
  >
    <h4 class="font-medium">アップロード結果</h4>
    <p class="text-sm">成功: {{ result.success }}件、 失敗: {{ result.failed }}件</p>
    <div
      v-if="result.errors.length > 0"
      class="mt-2"
    >
      <h5 class="text-sm font-medium">エラー詳細:</h5>
      <ul class="text-sm text-red-600">
        <li
          v-for="(errorMessage, index) in result.errors"
          :key="index"
        >
          {{ errorMessage }}
        </li>
      </ul>
      <div class="mt-3">
        <slot name="retry" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BulkUploadResult } from '~/lib/imageBulkUpload'

defineProps<{ result: BulkUploadResult }>()
</script>
