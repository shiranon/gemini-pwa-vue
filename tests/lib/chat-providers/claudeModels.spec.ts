import { describe, expect, it } from 'bun:test'
import { listClaudeModels } from '../../../app/lib/chat-providers/claudeModels'

const respondWith = (respond: () => Response) => {
  let requestCount = 0
  globalThis.fetch = Object.assign(
    async () => {
      requestCount++
      return respond()
    },
    { preconnect: () => {} }
  )
  return () => requestCount
}

describe('listClaudeModels', () => {
  it('APIから取得したモデルのうち、Claudeのものだけを返す', async () => {
    respondWith(() => Response.json({ data: [{ id: 'claude-new' }, { id: 'other' }], has_more: false }))
    expect(await listClaudeModels('key')).toEqual(['claude-new'])
  })

  it('APIキーがなければ、通信せずに固定の一覧を返す', async () => {
    const countRequests = respondWith(() => new Response())
    expect(await listClaudeModels('')).toContain('claude-opus-5-6')
    expect(countRequests()).toBe(0)
  })

  it('取得に失敗したら、固定の一覧を返す', async () => {
    respondWith(() => Response.json({ error: { message: 'invalid' } }, { status: 401 }))
    expect(await listClaudeModels('key')).toContain('claude-opus-5-6')
  })
})
