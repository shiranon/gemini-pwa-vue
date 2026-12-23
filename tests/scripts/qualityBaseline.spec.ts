import { describe, expect, it } from 'bun:test'
import { diffBaseline, extractNewClones, flattenKnipReport } from '../../scripts/lib/qualityBaseline'

describe('qualityBaseline', () => {
  it('knipの結果を行番号に依存しない一覧に変換する', () => {
    const report = {
      issues: [
        { file: 'b.ts', files: [], exports: [{ name: 'unused', line: 3 }] },
        { file: 'a.ts', files: [{ name: 'a.ts' }], exports: [] },
      ],
    }

    expect(flattenKnipReport(report)).toEqual(['exports: b.ts: unused', 'files: a.ts'])
  })

  it('増えた項目と解消済みの項目を区別する', () => {
    expect(diffBaseline(['kept', 'fixed'], ['kept', 'new'])).toEqual({ added: ['new'], resolved: ['fixed'] })
  })

  it('基準にない重複だけを取り出す', () => {
    const output = 'Clone found (typescript)\n - a.ts [1:1 - 9:1]\n   b.ts [1:1 - 9:1]\n\nClone found (typescript) [NEW]\n - c.ts [1:1 - 9:1]\n   d.ts [1:1 - 9:1]\n\nFound 2 clones (1 new).'

    expect(extractNewClones(output)).toEqual(['Clone found (typescript) [NEW]\n - c.ts [1:1 - 9:1]\n   d.ts [1:1 - 9:1]'])
  })
})
