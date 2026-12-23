/**
 * チャットの送信ストア
 *
 * どのAIを使う場合も、送信・中断・再送・返事の反映はここで行う。
 * AIごとの違いは lib/chat-providers に閉じ込める
 */

import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useChatTools } from '~/composables/useChatTools'
import { claudeProvider } from '~/lib/chat-providers/claude'
import { geminiProvider } from '~/lib/chat-providers/gemini'
import { ollamaProvider } from '~/lib/chat-providers/ollama'
import { openAiProvider } from '~/lib/chat-providers/openai'
import { isAbortError } from '~/lib/chat/apiError'
import { getReplyPrefix, prepareMessages } from '~/lib/chat/outgoingMessages'
import { proofreadReply, translateReplyThoughts } from '~/lib/chat/refineReply'
import { collectReply, converse, type Reply } from '~/lib/chat/reply'
import { withRetry, type RetryHooks } from '~/lib/chat/retry'
import { logger } from '~/lib/logger'
import { useChatStore } from '~/stores/chat'
import { useSettingsStore } from '~/stores/settings'
import { useSettingsProfilesStore } from '~/stores/settingsProfiles'
import type { ApiError, AttachedFile } from '~/types/chat'
import type { ChatProvider, ChatRequest, ChatRequestSettings } from '~/types/chat-provider'
import type { ApiProvider } from '~/types/settings'

export interface SendHooks extends RetryHooks {
  /** 設定に不足がなく、送信を始めた */
  onAccepted?: () => void
  /** 送信は成功したが、ユーザーに伝えることがある */
  onNotice?: (message: string) => void
}

export interface SendChatMessageOptions extends SendHooks {
  content: string
  attachments?: AttachedFile[]
}

/** 1回の送信操作。自動再送も含む */
interface Delivery {
  provider: ChatProvider
  settings: ChatRequestSettings
  hooks: SendHooks
  active: AbortController
}

const PROVIDERS: Record<ApiProvider, ChatProvider> = {
  gemini: geminiProvider,
  openai: openAiProvider,
  claude: claudeProvider,
  ollama: ollamaProvider,
}

/** 空の項目で、すでに届いた内容を消さないようにする */
const toMessageUpdates = (reply: Reply, prefix: string) => ({
  content: prefix + reply.text,
  ...(reply.thoughts && { thoughts: reply.thoughts }),
  ...(reply.functionCalls.length > 0 && { functionCalls: reply.functionCalls, functionResults: reply.functionResults }),
})

/** 1回分の送信。返事を受け取りながらチャットに書き込む */
const useReplyReceiver = () => {
  const chatStore = useChatStore()

  return async (provider: ChatProvider, request: ChatRequest, controller: AbortController): Promise<Reply> => {
    const { settings, signal } = request
    const prefix = getReplyPrefix(settings)
    let messageId: string | undefined

    const show = (reply: Reply) => {
      if (!messageId) {
        chatStore.setStreamingState('streaming')
        messageId = chatStore.beginReply()
      }
      const isShown = chatStore.updateReply(messageId, toMessageUpdates(reply, prefix))
      if (!isShown) controller.abort()
    }

    try {
      const reply = await collectReply(converse(provider.startConversation(request), request.tools), show, signal)
      if (!messageId) return reply

      const translatedThoughts = await translateReplyThoughts(reply, settings, signal)
      if (translatedThoughts) chatStore.updateReply(messageId, { translatedThoughts })
      const proofread = await proofreadReply(reply, settings, signal)
      if (proofread) chatStore.updateReply(messageId, { content: prefix + proofread, isProofread: true })
      return reply
    } catch (error) {
      if (messageId && !signal.aborted) chatStore.updateReply(messageId, { error: true })
      throw error
    }
  }
}

/** 現在の設定から、送信先と送信内容を組み立てる */
const useRequestBuilder = () => {
  const chatStore = useChatStore()
  const settingsStore = useSettingsStore()
  const profilesStore = useSettingsProfilesStore()
  const { createChatTools } = useChatTools()

  const getSettings = (): ChatRequestSettings => (profilesStore.activeProfile ? { ...settingsStore.settings, ...profilesStore.activeProfileSettingsWithTemporary } : settingsStore.settings)

  const buildRequest = (settings: ChatRequestSettings, signal: AbortSignal): ChatRequest => ({
    messages: prepareMessages(chatStore.currentMessages, settings),
    systemPrompt: chatStore.systemPrompt,
    settings,
    tools: chatStore.currentSession ? createChatTools(settings, chatStore.currentSession) : undefined,
    signal,
  })

  return { getSettings, buildRequest }
}

export const useChatSenderStore = defineStore('chatSender', () => {
  const chatStore = useChatStore()
  const { getSettings, buildRequest } = useRequestBuilder()
  const receiveReply = useReplyReceiver()

  const controller = ref<AbortController | null>(null)
  const isSending = computed(() => controller.value !== null)

  const cancelSending = () => controller.value?.abort()

  // 別のチャットへ切り替えたら、返事の行き先がなくなるので中断する
  watch(() => chatStore.sessionId, cancelSending, { flush: 'sync' })

  const notifyError = (error: ApiError | null, hooks: SendHooks) => {
    chatStore.setError(error)
    hooks.onError?.(error)
  }

  const requestReply = async ({ provider, settings, hooks, active }: Delivery): Promise<void> => {
    const { signal } = active
    const request = buildRequest(settings, signal)
    const run = async () => {
      const reply = await receiveReply(provider, request, active)
      if (reply.isTruncated) hooks.onNotice?.('最大トークン数に達したため、返事が途中で切れています')
    }
    await withRetry(run, { settings, signal, label: provider.label, hooks: { ...hooks, onError: (error) => notifyError(error, hooks) } })
  }

  /** 返事を最後まで受け取り、チャットを保存する。成功またはユーザーによる中断なら true を返す */
  const deliver = async (delivery: Delivery): Promise<boolean> => {
    const { sessionId } = chatStore
    let isSuccess = true
    try {
      await requestReply(delivery)
    } catch (error) {
      isSuccess = delivery.active.signal.aborted || isAbortError(error)
      if (!isSuccess) logger.error('送信に失敗しました', { component: 'useChatSenderStore', provider: delivery.provider.label }, error)
    }

    // 別のチャットへ切り替わっていたら、切り替え先には触れない
    if (chatStore.sessionId !== sessionId) return isSuccess
    if (isSuccess) {
      notifyError(null, delivery.hooks)
      chatStore.setStreamingState('completed')
    }
    await chatStore.saveSession()
    return isSuccess
  }

  /** 開いているチャットの最後のメッセージへの返事を求める */
  const send = async (hooks: SendHooks, addMessage?: () => void): Promise<boolean> => {
    if (isSending.value) return false
    const settings = getSettings()
    const provider = PROVIDERS[settings.apiProvider]
    const missing = provider.findMissingSetting(settings)
    if (missing) {
      notifyError({ ...missing, retirable: false }, hooks)
      return false
    }

    const active = new AbortController()
    controller.value = active
    try {
      addMessage?.()
      hooks.onAccepted?.()
      notifyError(null, hooks)
      chatStore.setStreamingState('connecting')
      void chatStore.saveSession()
      return await deliver({ provider, settings, hooks, active })
    } finally {
      controller.value = null
    }
  }

  const sendChatMessage = async ({ content, attachments, ...hooks }: SendChatMessageOptions): Promise<boolean> => await send(hooks, () => chatStore.addUserMessage(content.trim(), attachments))

  /** 最後のメッセージへの返事を、もう一度求める。失敗した返事は書き直す */
  const resend = async (hooks: SendHooks = {}): Promise<boolean> => await send(hooks)

  return { isSending, sendChatMessage, cancelSending, resend }
})
