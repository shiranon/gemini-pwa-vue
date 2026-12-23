<template>
  <Button
    v-bind="$attrs"
    variant="outline"
    class="size-10 p-2 text-lg sm:size-11"
    @click="fileInput?.click()"
  >
    <Icon
      icon="material-symbols:attach-file"
      class="h-5 w-5"
    />
  </Button>
  <input
    ref="fileInput"
    class="hidden"
    type="file"
    :accept="ATTACHMENT_LIMITS.SUPPORTED_TYPES.join(',')"
    multiple
    @change="attachSelectedFiles"
  />
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { useTemplateRef } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { ATTACHMENT_LIMITS } from '~/constants/constants'
import { convertFileToAttachedFile } from '~/lib/file'
import { logger } from '~/lib/logger'
import { useChatStore } from '~/stores/chat'

defineOptions({ inheritAttrs: false })

const chatStore = useChatStore()
const fileInput = useTemplateRef('fileInput')

const attachFile = async (file: File) => {
  try {
    chatStore.attachFile(await convertFileToAttachedFile(file))
  } catch (error) {
    logger.error('ファイル添付に失敗しました', { component: 'AttachmentButton', fileName: file.name }, error)
    toast.error(error instanceof Error ? error.message : `"${file.name}" の読み込みに失敗しました`)
  }
}

const attachSelectedFiles = async () => {
  const input = fileInput.value
  if (!input) return
  for (const file of Array.from(input.files ?? [])) await attachFile(file)
  // 同じファイルをもう一度選べるようにする
  input.value = ''
}
</script>
