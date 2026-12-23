export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogContext {
  /** コンポーネント名 */
  component?: string
  /** 関数名 */
  function?: string
  /** その他の情報 (開発時のみ出力される) */
  [key: string]: unknown
}
