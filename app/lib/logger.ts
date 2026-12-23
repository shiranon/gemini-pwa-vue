import type { LogContext, LogLevel } from '~/types/logger'

const LEVELS: LogLevel[] = ['debug', 'info', 'warn', 'error']

/** 開発・テスト・本番で出力する量を変えるロガー。本番でも追加の引数はそのまま出力される */
export class Logger {
  private readonly isDevelopment: boolean
  private readonly enableTimestamp: boolean
  private readonly minLevel: LogLevel

  constructor() {
    const environment = process.env.NODE_ENV ?? 'development'
    const isTest = environment === 'test'

    this.isDevelopment = environment === 'development'
    this.enableTimestamp = this.isDevelopment || isTest
    this.minLevel = isTest ? 'warn' : 'info'
  }

  debug(message: string, context?: LogContext, ...args: unknown[]): void {
    if (this.shouldLog('debug')) console.debug(...this.format('debug', message, context), ...args)
  }

  info(message: string, context?: LogContext, ...args: unknown[]): void {
    if (this.shouldLog('info')) console.info(...this.format('info', message, context), ...args)
  }

  warn(message: string, context?: LogContext, ...args: unknown[]): void {
    if (this.shouldLog('warn')) console.warn(...this.format('warn', message, context), ...args)
  }

  error(message: string, context?: LogContext, ...args: unknown[]): void {
    if (this.shouldLog('error')) console.error(...this.format('error', message, context), ...args)
  }

  private shouldLog(level: LogLevel): boolean {
    return this.isDevelopment || LEVELS.indexOf(level) >= LEVELS.indexOf(this.minLevel)
  }

  private format(level: LogLevel, message: string, context: LogContext = {}): unknown[] {
    const { component, function: functionName, timestamp: _timestamp, ...details } = context
    const labels = [this.enableTimestamp && new Date().toISOString(), level.toUpperCase(), component, functionName]
    const line = [...labels.filter(Boolean).map((label) => `[${label}]`), message].join(' ')
    return this.isDevelopment && Object.keys(details).length > 0 ? [line, details] : [line]
  }
}

export const logger = new Logger()
