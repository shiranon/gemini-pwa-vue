import { onMounted, ref, watch, type Ref } from 'vue'

export interface ModelOption {
  value: string
  label: string
}

export const toModelOptions = (names: readonly string[]): ModelOption[] => names.map((name) => ({ value: name, label: name }))

interface ModelOptionsSource {
  /** 一覧の取得に使う値 (APIキーやURL)。変わったら取得し直す */
  source: Ref<string>
  /** 失敗した場合の扱いも含めて、選択肢を返す */
  load: (source: string) => Promise<ModelOption[]>
  initialOptions?: ModelOption[]
  /** source が空でも取得するか */
  loadsWhenEmpty?: boolean
}

/** モデルの選択肢を読み込む。AIごとの違いは load で吸収する */
export const useModelOptions = ({ source, load, initialOptions = [], loadsWhenEmpty = false }: ModelOptionsSource) => {
  const modelOptions = ref<ModelOption[]>(initialOptions)
  const loadingModels = ref(false)

  const fetchModels = async () => {
    loadingModels.value = true
    try {
      modelOptions.value = await load(source.value)
    } finally {
      loadingModels.value = false
    }
  }

  const fetchIfPossible = async () => {
    if (source.value || loadsWhenEmpty) await fetchModels()
  }

  watch(source, fetchIfPossible)
  onMounted(fetchIfPossible)

  return { modelOptions, loadingModels, fetchModels }
}
