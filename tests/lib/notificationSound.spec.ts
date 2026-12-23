import { describe, expect, it } from 'bun:test'
import { findSoundFileProblem } from '~/lib/notificationSound'

describe('findSoundFileProblem', () => {
  it('5MB以下の音声ファイルは使える', () => {
    expect(findSoundFileProblem({ type: 'audio/mpeg', size: 5 * 1024 * 1024 })).toBeNull()
  })

  it('非音声ファイルを拒否する', () => {
    expect(findSoundFileProblem({ type: 'text/plain', size: 10 })).toBe('音声ファイルを選択してください')
  })

  it('ファイルサイズ制限をチェックする', () => {
    expect(findSoundFileProblem({ type: 'audio/mpeg', size: 5 * 1024 * 1024 + 1 })).toBe('ファイルサイズが大きすぎます（5MB以下にしてください）')
  })
})
