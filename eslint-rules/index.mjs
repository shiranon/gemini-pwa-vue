// @ts-check
/**
 * プロジェクト固有のESLintルール。
 * 既製ルールでは検知できない「バケツリレー」と「実コードを検証していないテスト」を対象にする。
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
    'test-imports-source': testImportsSource,
  },
}
