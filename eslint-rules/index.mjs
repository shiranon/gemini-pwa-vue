// @ts-check
/**
 * プロジェクト固有のESLintルール。
 * 既製ルールでは検知できない「バケツリレー」「通信まわりの不備」「実コードを検証していないテスト」を対象にする。
 */

/** @typedef {import('eslint').Rule.RuleModule} RuleModule */

/** @param {string} name */
const camelize = (name) => name.replace(/-(\w)/g, (_, char) => char.toUpperCase())

/**
 * プロパティ名・イベント名として使われるノードから文字列を取り出す
 * @param {any} node
 * @returns {string | null} 静的に決まらない場合は null
 */
const keyName = (node) => {
  if (node?.type === 'Identifier') return node.name
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value
  return null
}

/**
 * defineProps / defineEmits の型引数のメンバーを返す (同一ファイルの interface / type も解決する)
 * @param {any} typeNode
 * @param {any} program
 * @returns {any[]} 解決できない型の場合は空配列
 */
const typeMembers = (typeNode, program) => {
  if (typeNode?.type === 'TSTypeLiteral') return typeNode.members
  if (typeNode?.type !== 'TSTypeReference') return []
  for (const statement of program.body) {
    const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
    if (declaration?.id?.name !== typeNode.typeName.name) continue
    if (declaration.type === 'TSInterfaceDeclaration') return declaration.body.body
    if (declaration.type === 'TSTypeAliasDeclaration') return typeMembers(declaration.typeAnnotation, program)
  }
  return []
}

/**
 * アプリ独自の子コンポーネントかどうかを判定する関数を作る。
 * ネイティブ要素・外部ライブラリ・汎用UI (components/ui) への受け渡しは末端での利用なので、中継とみなさない
 * @param {any} program
 */
const createAppComponentMatcher = (program) => {
  /** @type {Map<string, string>} */
  const sources = new Map()
  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration') continue
    for (const specifier of statement.specifiers) sources.set(specifier.local.name, statement.source.value)
  }
  return (/** @type {any} */ element) => {
    const source = sources.get(element.rawName) ?? sources.get(camelize(`-${element.rawName}`))
    return source !== undefined && /^[~.]/.test(source) && !source.startsWith('~/components/ui/')
  }
}

/**
 * template用のvisitorを登録する。Vueファイル以外では何もしない
 * @param {any} context
 * @param {any} templateVisitor
 * @param {any} scriptVisitor
 */
const defineVueVisitor = (context, templateVisitor, scriptVisitor) => {
  const services = context.sourceCode.parserServices
  return services?.defineTemplateBodyVisitor ? services.defineTemplateBodyVisitor(templateVisitor, scriptVisitor) : {}
}

/** @type {RuleModule} */
const noPropDrilling = {
  meta: {
    type: 'suggestion',
    docs: { description: '自分では使わず子コンポーネントへ渡すだけのpropsを禁止する' },
    messages: {
      drilled: "props '{{name}}' はこのコンポーネントで使われず、子へ渡すだけになっています。slot・store・composableの利用を検討してください。",
    },
    schema: [],
  },
  create(context) {
    const program = /** @type {any} */ (context.sourceCode.ast)
    const isAppComponent = createAppComponentMatcher(program)
    /** @type {Map<string, any>} */
    const props = new Map()
    /** @type {Set<string>} */
    const used = new Set()
    /** @type {Set<string>} */
    const forwarded = new Set()
    /** @type {string | null} */
    let propsVariable = null
    let usesWholeProps = false

    return defineVueVisitor(
      context,
      {
        /** @param {any} node */
        VExpressionContainer(node) {
          for (const { id } of node.references) {
            const viaProps = propsVariable !== null && id.name === propsVariable && id.parent.type === 'MemberExpression'
            const name = viaProps ? keyName(id.parent.property) : id.name
            if (name === null || (!viaProps && id.name === propsVariable)) {
              usesWholeProps = true
              continue
            }
            const value = viaProps ? id.parent : id
            const expression = node.expression?.type === 'TSAsExpression' ? node.expression.expression : node.expression
            const attribute = node.parent
            const isBinding = attribute.type === 'VAttribute' && attribute.directive && attribute.key.name.name === 'bind'
            const isForwarded = isBinding && expression === value && isAppComponent(attribute.parent.parent)
            ;(isForwarded ? forwarded : used).add(name)
          }
        },
        "VElement[name='template']:exit"(/** @type {any} */ node) {
          if (node.parent.type !== 'VDocumentFragment' || usesWholeProps) return
          for (const [name, member] of props) {
            if (forwarded.has(name) && !used.has(name)) context.report({ node: member, messageId: 'drilled', data: { name } })
          }
        },
      },
      {
        /** @param {any} node */
        "CallExpression[callee.name='defineProps']"(node) {
          for (const member of typeMembers(node.typeArguments?.params[0], program)) {
            const name = keyName(member.key)
            if (name) props.set(camelize(name), member)
          }
          const outer = node.parent.type === 'CallExpression' ? node.parent : node
          const declarator = outer.parent
          if (declarator.type !== 'VariableDeclarator') return
          propsVariable = declarator.id.type === 'Identifier' ? declarator.id.name : null
          for (const variable of context.sourceCode.getDeclaredVariables(declarator)) {
            for (const reference of variable.references) {
              const id = /** @type {any} */ (reference.identifier)
              // vue-eslint-parser は template から使われる変数に、宣言自身を指す疑似的な参照を追加するため除く
              const isDeclaration = declarator.id.range[0] <= id.range[0] && id.range[1] <= declarator.id.range[1]
              if (isDeclaration) continue
              if (variable.name !== propsVariable) used.add(variable.name)
              else if (id.parent.type === 'MemberExpression' && id.parent.object === id && !id.parent.computed) used.add(id.parent.property.name)
              else usesWholeProps = true
            }
          }
        },
      }
    )
  },
}

/** @type {RuleModule} */
const noEmitRelay = {
  meta: {
    type: 'suggestion',
    docs: { description: '子コンポーネントのイベントをそのまま親へ中継するだけの処理を禁止する' },
    messages: {
      relayed: "イベント '{{name}}' を中継するだけになっています。処理する場所の近くで受けるか、store・composableの利用を検討してください。",
    },
    schema: [],
  },
  create(context) {
    const isAppComponent = createAppComponentMatcher(context.sourceCode.ast)
    return defineVueVisitor(
      context,
      {
        /** @param {any} node */
        "VAttribute[directive=true][key.name.name='on'] > VExpressionContainer CallExpression"(node) {
          if (!['$emit', 'emit'].includes(node.callee.name)) return
          const [event, ...payload] = node.arguments
          let container = node.parent
          /** @type {string[]} */
          const parameters = ['$event']
          while (container.type !== 'VExpressionContainer') {
            if (container.type === 'ArrowFunctionExpression') parameters.push(...container.params.map((/** @type {any} */ param) => param.name))
            container = container.parent
          }
          const attribute = container.parent
          const listened = attribute.key.argument?.name
          const emitted = keyName(event)
          if (!isAppComponent(attribute.parent.parent) || !listened || !emitted) return
          const isSameEvent = camelize(listened) === camelize(emitted)
          const isPlainPayload = payload.every((/** @type {any} */ argument) => argument.type === 'Identifier' && parameters.includes(argument.name))
          if (isSameEvent && isPlainPayload) context.report({ node: attribute, messageId: 'relayed', data: { name: emitted } })
        },
      },
      {}
    )
  },
}

/** @type {RuleModule} */
const fetchNeedsSignal = {
  meta: {
    type: 'problem',
    docs: { description: 'タイムアウトや中断の手段がない fetch を禁止する' },
    messages: { missing: 'fetch に signal を渡してください。応答がない場合に待ち続けます (例: AbortSignal.timeout(ms))。' },
    schema: [],
  },
  create(context) {
    return {
      "CallExpression[callee.type='Identifier'][callee.name='fetch']"(/** @type {any} */ node) {
        const [url, options] = node.arguments
        // data: URL の変換は通信しないため対象外
        if (/dataUrl/i.test(keyName(url) ?? '')) return
        // 変数で渡された場合は中身を追えないため報告しない
        if (options && options.type !== 'ObjectExpression') return
        const properties = options?.properties ?? []
        const hasSignal = properties.some((/** @type {any} */ property) => property.type === 'SpreadElement' || keyName(property.key) === 'signal')
        if (!hasSignal) context.report({ node, messageId: 'missing' })
      },
    }
  },
}

const EXTERNAL_DATA_SOURCES = new Set(['JSON.parse', 'json', 'readBody'])

/** @type {RuleModule} */
const validateExternalData = {
  meta: {
    type: 'problem',
    docs: { description: '外部から来たデータを検証せず、型アサーションで信用することを禁止する' },
    messages: { unchecked: '外部から来たデータを `as` で決めつけず、zod などで検証してください。形が違っても型エラーになりません。' },
    schema: [],
  },
  create(context) {
    return {
      TSAsExpression(/** @type {any} */ node) {
        // `as unknown` は検証前の値を安全に扱う書き方なので許可する
        if (node.typeAnnotation.type === 'TSUnknownKeyword') return
        const value = node.expression.type === 'AwaitExpression' ? node.expression.argument : node.expression
        if (value.type !== 'CallExpression') return
        const { callee } = value
        const method = callee.type === 'MemberExpression' ? keyName(callee.property) : callee.name
        const name = callee.object?.name === 'JSON' ? `JSON.${method}` : method
        if (EXTERNAL_DATA_SOURCES.has(name)) context.report({ node, messageId: 'unchecked' })
      },
    }
  },
}

const SECRET_NAME = /(?:api_?key|secret|password|access_?token|refresh_?token)$/i
const LOG_METHODS = new Set(['debug', 'info', 'warn', 'error', 'log', 'devOnly', 'testOnly'])

/** @type {RuleModule} */
const noSecretLogging = {
  meta: {
    type: 'problem',
    docs: { description: 'APIキーなどの秘密情報を含む値をログに渡すことを禁止する (型情報を使用)' },
    messages: { secret: "ログに渡している値に秘密情報 '{{name}}' が含まれています。必要な項目だけを渡してください。" },
    schema: [],
  },
  create(context) {
    const services = context.sourceCode.parserServices
    if (!services?.program) return {}
    const checker = services.program.getTypeChecker()

    /**
     * @param {any} node
     * @returns {string | undefined} 含まれている秘密情報の名前
     */
    const findSecret = (node) => {
      if (node.type === 'ObjectExpression') {
        for (const property of node.properties) {
          const found = property.type === 'SpreadElement' ? findSecret(property.argument) : findSecret(property.value)
          if (found) return found
        }
        return undefined
      }
      const type = checker.getNonNullableType(services.getTypeAtLocation(node))
      const own = node.type === 'MemberExpression' ? keyName(node.property) : node.type === 'Identifier' ? node.name : null
      const isText = checker.typeToString(type) === 'string'
      if (own && isText) return SECRET_NAME.test(own) ? own : undefined
      if (isText || type.getCallSignatures().length > 0) return undefined
      const types = type.isUnion() ? type.types : [type]
      return types.flatMap((/** @type {any} */ member) => member.getProperties().map((/** @type {any} */ property) => property.name)).find((/** @type {string} */ name) => SECRET_NAME.test(name))
    }

    return {
      CallExpression(/** @type {any} */ node) {
        const { callee } = node
        if (callee.type !== 'MemberExpression' || !['logger', 'console'].includes(callee.object.name) || !LOG_METHODS.has(keyName(callee.property) ?? '')) return
        for (const argument of node.arguments) {
          const name = argument.type === 'SpreadElement' ? undefined : findSecret(argument)
          if (name) context.report({ node: argument, messageId: 'secret', data: { name } })
        }
      },
    }
  },
}

/** @type {RuleModule} */
const testImportsSource = {
  meta: {
    type: 'problem',
    docs: { description: 'アプリのコードを一度も読み込まないテストファイルを禁止する' },
    messages: {
      missing: 'アプリのコードを読み込んでいません。モックやテスト内の値だけを検証しても、実装の不具合は検出できません。',
      vueFile: 'bun:test では .vue の import がファイルパスの文字列になり、コンポーネントを検証できません。',
    },
    schema: [],
  },
  create(context) {
    let importsSource = false
    /** @param {any} source */
    const check = (source) => {
      if (typeof source?.value !== 'string' || !/^(?:~\/|(?:\.\.\/)+(?:app|server|eslint-rules|scripts)\/)/.test(source.value)) return
      importsSource = true
      if (source.value.endsWith('.vue')) context.report({ node: source, messageId: 'vueFile' })
    }
    return {
      ImportDeclaration(/** @type {any} */ node) {
        if (node.importKind !== 'type') check(node.source)
      },
      ImportExpression(/** @type {any} */ node) {
        check(node.source)
      },
      // tests/helpers/vueSfc.ts は、app からの相対パスで .vue を読み込む
      "CallExpression[callee.name='loadComponent']"() {
        importsSource = true
      },
      'Program:exit'(node) {
        if (!importsSource) context.report({ node, loc: { line: 1, column: 0 }, messageId: 'missing' })
      },
    }
  },
}

export default {
  meta: { name: 'local' },
  rules: {
    'no-prop-drilling': noPropDrilling,
    'no-emit-relay': noEmitRelay,
    'fetch-needs-signal': fetchNeedsSignal,
    'validate-external-data': validateExternalData,
    'no-secret-logging': noSecretLogging,
    'test-imports-source': testImportsSource,
  },
}
