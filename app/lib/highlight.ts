import Prism from 'prismjs'
import 'prismjs/components/prism-bash'
import 'prismjs/components/prism-json'
import 'prismjs/components/prism-markdown'
import 'prismjs/components/prism-python'
import 'prismjs/components/prism-typescript'

/** コードを色分けしたHTMLにする。HTMLの特殊文字は必ずエスケープされる。対応していない言語は色を付けない */
export const highlight = (code: string, language: string): string => {
  const grammar: unknown = Prism.languages[language]
  // languages には、言語の定義のほかに extend などの関数も入っている
  return Prism.highlight(code, typeof grammar === 'object' && grammar !== null ? grammar : {}, language)
}
