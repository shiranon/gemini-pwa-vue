import { onScopeDispose, ref } from 'vue'
import { useBackgroundImages } from '~/composables/useBackgroundImages'
import { getFileNameWithoutExtension } from '~/lib/imageBulkUpload'

interface SelectedImage {
  file: File
  name: string
  previewUrl: string
}

/** 背景画像を、名前を確認しながら追加するフォーム */
export function useBackgroundUpload(getCategoryId: () => string) {
  const { uploadImage } = useBackgroundImages()

  const selectedImages = ref<SelectedImage[]>([])
  const isUploading = ref(false)
  const uploadedCount = ref(0)
  const error = ref<string | null>(null)

  const addFiles = (files: File[]) => {
    error.value = null
    const images = files.filter((file) => file.type.startsWith('image/'))
    selectedImages.value.push(...images.map((file) => ({ file, name: getFileNameWithoutExtension(file.name), previewUrl: URL.createObjectURL(file) })))
  }

  const removeImage = (previewUrl: string) => {
    URL.revokeObjectURL(previewUrl)
    selectedImages.value = selectedImages.value.filter((image) => image.previewUrl !== previewUrl)
  }

  /** 1枚以上アップロードできたら true を返す */
  const upload = async (): Promise<boolean> => {
    isUploading.value = true
    uploadedCount.value = 0
    error.value = null

    const failedNames: string[] = []
    for (const { file, name } of selectedImages.value) {
      if (!(await uploadImage(getCategoryId(), name.trim(), file))) failedNames.push(name)
      uploadedCount.value++
    }

    if (failedNames.length > 0) error.value = `${failedNames.length}件のアップロードに失敗しました: ${failedNames.join(', ')}`
    isUploading.value = false
    return failedNames.length < selectedImages.value.length
  }

  onScopeDispose(() => selectedImages.value.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl)))

  return { selectedImages, isUploading, uploadedCount, error, addFiles, removeImage, upload }
}
