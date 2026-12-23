/** AIに画像の使い方を伝えるための、キャラクターの画像URLと衣装・表情の一覧 */
export const buildCharacterPrompt = (characterName: string, outfitNames: string[], expressions: string[]): string => `【画像URL】
:character/${characterName}/{現在の服装}/{下記の中から最適な表情を選択}

【URLリスト】
【マークダウンの対象となるキャラクタ】
${characterName}
【マークダウンの対象となる対象服装一覧】
${outfitNames.join('\n')}
【マークダウンの対象となる対象表情一覧】
${[...new Set(expressions)].join('\n')}`
