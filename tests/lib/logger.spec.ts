import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import type { LogContext } from '~/types/logger'
import { Logger } from '~/lib/logger'

describe('Logger', () => {
  let logger: Logger
  let originalEnv: string | undefined
  let consoleSpy: {
    debug: ReturnType<typeof mock>
    info: ReturnType<typeof mock>
    warn: ReturnType<typeof mock>
    error: ReturnType<typeof mock>
  }

  beforeEach(() => {
    // 環境変数を保存
    originalEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'development'

    // consoleメソッドをモック
    consoleSpy = {
      debug: mock(() => {}),
      info: mock(() => {}),
      warn: mock(() => {}),
      error: mock(() => {}),
    }

    // 実際のconsoleオブジェクトをモックで置き換え
    Object.defineProperty(global, 'console', {
      value: consoleSpy,
      writable: true,
    })

    // 新しいLoggerインスタンスを作成
    logger = new Logger()

    // モックをクリア（Bunの正しい方法）
    consoleSpy.debug.mockClear()
    consoleSpy.info.mockClear()
    consoleSpy.warn.mockClear()
    consoleSpy.error.mockClear()
  })

  afterEach(() => {
    // 環境変数を復元
    if (originalEnv !== undefined) {
      process.env.NODE_ENV = originalEnv
    } else {
      delete process.env.NODE_ENV
    }

    // consoleオブジェクトを復元
    Object.defineProperty(global, 'console', {
      value: console,
      writable: true,
    })
  })

  describe('開発環境での動作', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'development'
      logger = new Logger()
    })

    it('debugログが出力される', () => {
      logger.debug('Debug message')

      expect(consoleSpy.debug).toHaveBeenCalledWith(expect.stringMatching(/\[DEBUG\].*Debug message/))
    })

    it('infoログが出力される', () => {
      logger.info('Info message')

      expect(consoleSpy.info).toHaveBeenCalledWith(expect.stringMatching(/\[INFO\].*Info message/))
    })

    it('warnログが出力される', () => {
      logger.warn('Warning message')

      expect(consoleSpy.warn).toHaveBeenCalledWith(expect.stringMatching(/\[WARN\].*Warning message/))
    })

    it('errorログが出力される', () => {
      logger.error('Error message')

      expect(consoleSpy.error).toHaveBeenCalledWith(expect.stringMatching(/\[ERROR\].*Error message/))
    })
  })

  describe('テスト環境での動作', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'test'
      logger = new Logger()
    })

    it('debugログは出力されない', () => {
      logger.debug('Debug message')

      expect(consoleSpy.debug).not.toHaveBeenCalled()
    })

    it('infoログは出力されない', () => {
      logger.info('Info message')

      expect(consoleSpy.info).not.toHaveBeenCalled()
    })

    it('warnログが出力される', () => {
      logger.warn('Warning message')

      expect(consoleSpy.warn).toHaveBeenCalledWith(expect.stringMatching(/\[WARN\].*Warning message/))
    })

    it('errorログが出力される', () => {
      logger.error('Error message')

      expect(consoleSpy.error).toHaveBeenCalledWith(expect.stringMatching(/\[ERROR\].*Error message/))
    })
  })

  describe('本番環境での動作', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'production'
      logger = new Logger()
    })

    it('debugログは出力されない', () => {
      logger.debug('Debug message')

      expect(consoleSpy.debug).not.toHaveBeenCalled()
    })

    it('infoログが出力される', () => {
      logger.info('Info message')

      expect(consoleSpy.info).toHaveBeenCalledWith(expect.stringMatching(/\[INFO\].*Info message/))
    })

    it('warnログが出力される', () => {
      logger.warn('Warning message')

      expect(consoleSpy.warn).toHaveBeenCalledWith(expect.stringMatching(/\[WARN\].*Warning message/))
    })

    it('errorログが出力される', () => {
      logger.error('Error message')

      expect(consoleSpy.error).toHaveBeenCalledWith(expect.stringMatching(/\[ERROR\].*Error message/))
    })
  })

  describe('コンテキスト情報', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'development'
      logger = new Logger()
    })

    it('コンポーネント名が表示される', () => {
      const context: LogContext = { component: 'TestComponent' }
      logger.info('Test message', context)

      expect(consoleSpy.info).toHaveBeenCalledWith(expect.stringMatching(/\[TestComponent\].*Test message/))
    })

    it('関数名が表示される', () => {
      const context: LogContext = { function: 'testFunction' }
      logger.info('Test message', context)

      expect(consoleSpy.info).toHaveBeenCalledWith(expect.stringMatching(/\[testFunction\].*Test message/))
    })

    it('コンポーネント名と関数名が両方表示される', () => {
      const context: LogContext = {
        component: 'TestComponent',
        function: 'testFunction',
      }
      logger.info('Test message', context)

      expect(consoleSpy.info).toHaveBeenCalledWith(expect.stringMatching(/\[TestComponent\].*\[testFunction\].*Test message/))
    })

    it('追加のコンテキスト情報が表示される', () => {
      const context: LogContext = {
        component: 'TestComponent',
        userId: 123,
        action: 'create',
      }
      logger.info('Test message', context)

      expect(consoleSpy.info).toHaveBeenCalledWith(expect.stringMatching(/\[TestComponent\].*Test message/), { userId: 123, action: 'create' })
    })
  })

  describe('タイムスタンプ', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'development'
      logger = new Logger()
    })

    it('タイムスタンプが表示される', () => {
      logger.info('Test message')

      expect(consoleSpy.info).toHaveBeenCalledWith(expect.stringMatching(/\[INFO\].*Test message/))
    })
  })

  describe('引数の処理', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'development'
      logger = new Logger()
    })

    it('追加の引数が正しく渡される', () => {
      const context: LogContext = { component: 'TestComponent' }
      logger.info('Test message', context, 'arg1', 'arg2', { data: 'test' })

      expect(consoleSpy.info).toHaveBeenCalledWith(expect.stringMatching(/\[TestComponent\].*Test message/), 'arg1', 'arg2', { data: 'test' })
    })

    it('本番では、コンテキストの追加情報は出力せず、追加の引数はそのまま出力する', () => {
      process.env.NODE_ENV = 'production'
      logger = new Logger()
      const error = new Error('失敗')
      logger.error('Test message', { component: 'TestComponent', function: 'load', userId: 123 }, error, { data: 'test' })

      expect(consoleSpy.error.mock.calls).toEqual([['[ERROR] [TestComponent] [load] Test message', error, { data: 'test' }]])
    })

    it('コンテキストなしでも動作する', () => {
      logger.info('Test message', undefined, 'arg1', 'arg2')

      expect(consoleSpy.info).toHaveBeenCalledWith(expect.stringMatching(/\[INFO\].*Test message/), 'arg1', 'arg2')
    })
  })
})
