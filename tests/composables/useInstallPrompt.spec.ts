import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { effectScope } from 'vue'

const browser = new EventTarget()
Object.assign(globalThis, { window: browser })

const { useInstallPrompt } = await import('~/composables/useInstallPrompt')

const createPromptEvent = (outcome: Promise<unknown> = Promise.resolve({ outcome: 'accepted' })) =>
  Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: mock(async () => {}),
    userChoice: outcome,
  })

describe('useInstallPrompt', () => {
  let scope = effectScope()
  const start = () => {
    const result = scope.run(useInstallPrompt)
    if (!result) throw new Error('スコープが終了しています')
    return result
  }

  beforeEach(() => {
    scope.stop()
    scope = effectScope()
  })

  it('ブラウザ標準の案内を止め、インストールできる状態にする', () => {
    const { canInstall } = start()
    const event = createPromptEvent()
    expect(canInstall.value).toBe(false)
    browser.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(canInstall.value).toBe(true)
  })

  it('インストールを実行し、利用者が選び終わったら案内を閉じる', async () => {
    const { canInstall, install } = start()
    const choice = Promise.withResolvers<unknown>()
    const event = createPromptEvent(choice.promise)
    browser.dispatchEvent(event)
    const installing = install()
    await Bun.sleep(0)
    expect(event.prompt).toHaveBeenCalledTimes(1)
    expect(canInstall.value).toBe(true)
    choice.resolve({ outcome: 'dismissed' })
    await installing
    expect(canInstall.value).toBe(false)
  })

  it('キャンセルすると案内を閉じ、その後は実行しない', async () => {
    const { canInstall, install, cancelInstall } = start()
    const event = createPromptEvent()
    browser.dispatchEvent(event)
    cancelInstall()
    await install()
    expect(canInstall.value).toBe(false)
    expect(event.prompt).not.toHaveBeenCalled()
  })
})
