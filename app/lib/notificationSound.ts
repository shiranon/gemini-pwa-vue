const MAX_SOUND_SIZE = 5 * 1024 * 1024

/** 通知音に使えないファイルなら、その理由を返す */
export const findSoundFileProblem = ({ type, size }: Pick<File, 'type' | 'size'>): string | null => {
  if (!type.startsWith('audio/')) return '音声ファイルを選択してください'
  if (size > MAX_SOUND_SIZE) return 'ファイルサイズが大きすぎます（5MB以下にしてください）'
  return null
}
