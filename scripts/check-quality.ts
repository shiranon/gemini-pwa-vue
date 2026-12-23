#!/usr/bin/env bun
/**
 * ESLint では見られない「未使用コード (knip)」と「コードの重複 (jscpd)」の増加を検知する。
 *
 * 既知の違反は quality/ の基準ファイルに記録し、増えた場合だけ失敗させる。
 * 未使用コードは、解消済みの項目が基準に残っている場合も失敗させ、後から同じ違反が紛れ込むのを防ぐ。
 * `--update` を付けると、現在の結果で基準を書き換える。
 */
import { diffBaseline, extractNewClones, flattenKnipReport } from './lib/qualityBaseline'

const UNUSED_BASELINE_PATH = 'quality/unused-baseline.json'
const shouldUpdate = process.argv.includes('--update')

const run = async (...command: string[]) => {
  const proc = Bun.spawn(['bun', 'x', ...command], { stdout: 'pipe', stderr: 'pipe' })
  const [stdout, stderr, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited])
  return { stdout, stderr, code }
}

const checkUnused = async (): Promise<boolean> => {
  const { stdout, stderr } = await run('knip', '--reporter', 'json', '--no-exit-code')
  if (!stdout.startsWith('{')) {
    console.error(`[未使用コード] knip の実行に失敗しました。\n${stdout}${stderr}`)
    return false
  }

  const current = flattenKnipReport(JSON.parse(stdout))
  if (shouldUpdate) {
    await Bun.write(UNUSED_BASELINE_PATH, `${JSON.stringify(current, null, 2)}\n`)
    console.log(`[未使用コード] 基準を更新しました (${current.length}件)`)
    return true
  }

  const { added, resolved } = diffBaseline(await Bun.file(UNUSED_BASELINE_PATH).json(), current)
  if (added.length > 0) console.error(`[未使用コード] 新しい違反があります:\n${added.map((item) => `  + ${item}`).join('\n')}`)
  if (resolved.length > 0) {
    console.error(`[未使用コード] 解消済みの項目が基準に残っています。\`bun run quality:update\` を実行してください:\n${resolved.map((item) => `  - ${item}`).join('\n')}`)
  }
  if (added.length > 0 || resolved.length > 0) return false

  console.log(`[未使用コード] 増加なし (既知 ${current.length}件)`)
  return true
}

const checkDuplicates = async (): Promise<boolean> => {
  const { stdout, stderr, code } = await run('jscpd', '--no-colors', '--no-tips', '--reporters', 'console', shouldUpdate ? '--update-baseline' : '--fail-on-new-clones')
  if (code !== 0) {
    const clones = extractNewClones(stdout)
    console.error(`[重複] 新しい重複があります:\n${clones.length > 0 ? clones.join('\n') : stdout + stderr}`)
    return false
  }
  console.log(shouldUpdate ? '[重複] 基準を更新しました' : '[重複] 増加なし')
  return true
}

const results = await Promise.all([checkUnused(), checkDuplicates()])
process.exit(results.every(Boolean) ? 0 : 1)
