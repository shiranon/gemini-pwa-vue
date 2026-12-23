/** 保存された画像を img の src や CSS に使える Data URL にする */
export const toDataUrl = (image: { mimeType: string; base64Data: string }): string => `data:${image.mimeType};base64,${image.base64Data}`
