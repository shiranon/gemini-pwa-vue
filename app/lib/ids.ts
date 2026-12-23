/** `種類_日時_乱数` の形式のID */
const createIdGenerator = (prefix: string) => (): string => `${prefix}_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`

export const generateChatId = createIdGenerator('chat')
export const generateMessageId = createIdGenerator('msg')
export const generateFileId = createIdGenerator('file')
export const generateSoundId = createIdGenerator('sound')
