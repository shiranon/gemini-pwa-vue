type KnipIssue = { file: string } & Record<string, unknown>

/** knip のJSON出力を、行番号に依存しない `種類: ファイル: 名前` の一覧に変換する */
export const flattenKnipReport = (report: { issues: KnipIssue[] }): string[] =>
  report.issues
    .flatMap(({ file, ...groups }) =>
      Object.entries(groups).flatMap(([kind, items]) => (Array.isArray(items) ? items.map((item: { name: string }) => (kind === 'files' ? `${kind}: ${file}` : `${kind}: ${file}: ${item.name}`)) : []))
    )
    .sort()

export const diffBaseline = (baseline: string[], current: string[]) => ({
  added: current.filter((item) => !baseline.includes(item)),
  resolved: baseline.filter((item) => !current.includes(item)),
})

/** jscpd のコンソール出力から、基準にない重複のブロックだけを取り出す */
export const extractNewClones = (output: string): string[] =>
  output
    .split(/^(?=Clone found )/m)
    .filter((block) => block.startsWith('Clone found ') && block.split('\n')[0]?.includes('[NEW]'))
    .map((block) => block.split('\n').slice(0, 3).join('\n'))
