import { afterEach, describe, expect, it, mock } from 'bun:test'
import { proofreadText } from '~/lib/proofreader'

const originalFetch = globalThis.fetch
const bodies: string[] = []

const respondWith = (candidate: Record<string, unknown>) => {
  bodies.length = 0
  const respond = mock((_url: string, init: RequestInit) => {
    bodies.push(String(init.body))
    return Promise.resolve(Response.json({ candidates: [candidate] }))
  })
  globalThis.fetch = Object.assign(respond, { preconnect: originalFetch.preconnect }) as unknown as typeof fetch
}

const proofread = (text: string, systemInstruction?: string) => proofreadText(text, { apiKey: 'gemini-key', model: 'model', systemInstruction })

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('proofreadText', () => {
  it('校正後の文章を返す', async () => {
    respondWith({ content: { parts: [{ text: '校正後' }] }, finishReason: 'STOP' })

    expect(await proofread(' 校正前 ', '読点を減らす')).toBe('校正後')
    expect(bodies[0]).toContain('本文のみ:\\n\\n校正前"')
    expect(bodies[0]).toContain('読点を減らす')
  })

  it('指示が空なら、既定の指示を使う', async () => {
    respondWith({ content: { parts: [{ text: '校正後' }] }, finishReason: 'STOP' })

    await proofread('校正前', ' ')
    expect(bodies[0]).toContain('あなたは優れた日本語の校正者です')
  })

  it.each([
    { name: '途中で切れた応答', candidate: { content: { parts: [{ text: '途中' }] }, finishReason: 'MAX_TOKENS' } },
    { name: '空の応答', candidate: { content: { parts: [] }, finishReason: 'STOP' } },
    { name: '空白だけの応答', candidate: { content: { parts: [{ text: ' ' }] }, finishReason: 'STOP' } },
  ])('$name なら、元の文章をそのまま返す', async ({ candidate }) => {
    respondWith(candidate)

    expect(await proofread(' 校正前 ')).toBe(' 校正前 ')
  })

  it('空白だけの文章では通信しない', async () => {
    respondWith({})

    expect(await proofread('  ')).toBe('')
    expect(bodies).toHaveLength(0)
  })
})
