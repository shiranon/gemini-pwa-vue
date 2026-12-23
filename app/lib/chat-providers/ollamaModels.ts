import { z } from 'zod'

const REQUEST_TIMEOUT_MS = 10_000

const modelListSchema = z.object({ models: z.array(z.object({ name: z.string() })).nullish() })

/** Ollamaにダウンロードされているモデルの名前を取得する */
export const fetchOllamaModelNames = async (baseUrl: string): Promise<string[]> => {
  const response = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`Ollama API error: ${response.status}`)
  const { models } = modelListSchema.parse(await response.json())
  return (models ?? []).map(({ name }) => name)
}
