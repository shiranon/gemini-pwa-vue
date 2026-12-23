// @ts-check
import { createConfigForNuxt } from '@nuxt/eslint-config/flat'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import prettierPlugin from 'eslint-plugin-prettier'
import prettierConfig from 'eslint-config-prettier'
import sonarjs from 'eslint-plugin-sonarjs'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import localRules from './eslint-rules/index.mjs'

/** 依存してよい向き: pages/components → stores/composables → lib → types */
const LAYER_ZONES = [
  { target: './app/types', from: './app', except: ['./types', './constants'], message: 'types は型と定数だけに依存してください。' },
  { target: './app/lib', from: ['./app/stores', './app/composables', './app/components', './app/pages'], message: 'lib から上位層 (stores / composables / components) に依存しないでください。' },
  { target: ['./app/stores', './app/composables'], from: ['./app/components', './app/pages'], message: 'stores / composables から画面に依存しないでください。' },
]

const DUPLICATED_KEY_LIST = {
  selector: "ArrayExpression > Literal[value='claudeApiKey']",
  message: 'APIキー名の一覧を複製しないでください。追加時に漏れるとキーがログやバックアップに出力されます。',
}

const WRAPPED_API_ERROR = {
  selector: "CatchClause ThrowStatement > NewExpression[callee.name='Error']",
  message: '通信エラーを新しい Error で包むと、ユーザーによる中断やHTTPステータスを判定できなくなります。元のエラーを投げるか、専用のエラー型に変換してください。',
}

export default createConfigForNuxt({
  features: {
    tooling: true,
  },
}).append(
  {
    files: ['**/*.vue', '**/*.ts', '**/*.js', '**/*.mjs'],
    plugins: {
      prettier: prettierPlugin,
    },
    rules: {
      'vue/require-default-prop': 'off',
      'vue/prop-name-casing': 'off',
      'prettier/prettier': [
        'error',
        {
          printWidth: 200,
        },
      ],
      'no-console': 'off',
    },
  },
  {
    name: 'quality/complexity',
    files: ['app/**/*.{ts,vue}', 'server/**/*.ts'],
    ignores: ['app/components/ui/**'],
    plugins: { sonarjs },
    rules: {
      ...sonarjs.configs.recommended.rules,
      // @typescript-eslint/no-unused-vars と重複する
      'sonarjs/no-unused-vars': 'off',
      // no-nested-ternary と重複する
      'sonarjs/no-nested-conditional': 'off',
      // @typescript-eslint/no-deprecated と重複する
      'sonarjs/deprecation': 'off',
      'sonarjs/cognitive-complexity': ['error', 10],
      complexity: ['error', { max: 10, variant: 'modified' }],
      'max-depth': ['error', 3],
      'max-params': ['error', 3],
      'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    name: 'quality/common-mistakes',
    files: ['app/**/*.{ts,vue}', 'server/**/*.ts'],
    ignores: ['app/components/ui/**'],
    rules: {
      eqeqeq: 'error',
      'consistent-return': 'error',
      'no-alert': 'error',
      'no-else-return': 'error',
      'no-lonely-if': 'error',
      'no-nested-ternary': 'error',
      'no-param-reassign': 'error',
      '@typescript-eslint/no-shadow': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
    },
  },
  {
    name: 'quality/types',
    files: ['app/**/*.{ts,vue}', 'server/**/*.ts'],
    ignores: ['app/components/ui/**', 'app/service-worker/**'],
    plugins: { '@typescript-eslint': tsPlugin, local: localRules },
    languageOptions: {
      parserOptions: { project: ['./tsconfig.json'], tsconfigRootDir: import.meta.dirname, extraFileExtensions: ['.vue'] },
    },
    rules: {
      // 非同期の扱い漏れ
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/return-await': ['error', 'error-handling-correctness-only'],
      '@typescript-eslint/only-throw-error': 'error',
      '@typescript-eslint/prefer-promise-reject-errors': 'error',
      '@typescript-eslint/use-unknown-in-catch-callback-variable': 'error',

      // 型の抜け穴
      '@typescript-eslint/no-unsafe-type-assertion': 'error',
      '@typescript-eslint/no-unnecessary-type-assertion': 'error',
      '@typescript-eslint/no-unnecessary-condition': 'error',
      '@typescript-eslint/no-redundant-type-constituents': 'error',
      '@typescript-eslint/no-base-to-string': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
      '@typescript-eslint/no-deprecated': 'error',
      '@typescript-eslint/prefer-nullish-coalescing': 'error',
      '@typescript-eslint/prefer-optional-chain': 'error',

      // 通信
      'local/no-secret-logging': 'error',
    },
  },
  {
    // ESLint は .vue の型を解決できず誤検知になるため、.ts だけを対象にする
    name: 'quality/types-ts-only',
    files: ['app/**/*.ts', 'server/**/*.ts'],
    ignores: ['app/components/ui/**', 'app/service-worker/**'],
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
    },
  },
  {
    name: 'quality/communication',
    files: ['app/**/*.{ts,vue}', 'server/**/*.ts'],
    plugins: { local: localRules },
    rules: {
      'local/fetch-needs-signal': 'error',
      'local/validate-external-data': 'error',
    },
  },
  {
    name: 'quality/dependencies',
    files: ['app/**/*.{ts,vue}'],
    ignores: ['app/components/ui/**'],
    settings: {
      'import-x/resolver-next': [createTypeScriptImportResolver({ project: '.nuxt/tsconfig.json' })],
      'import-x/parsers': { '@typescript-eslint/parser': ['.ts'], 'vue-eslint-parser': ['.vue'] },
      'import-x/extensions': ['.ts', '.vue'],
    },
    rules: {
      'import/no-cycle': ['error', { ignoreExternal: true }],
      'import/no-restricted-paths': ['error', { zones: LAYER_ZONES }],
    },
  },
  {
    name: 'quality/single-source',
    files: ['app/**/*.{ts,vue}'],
    rules: {
      'no-restricted-syntax': ['error', DUPLICATED_KEY_LIST],
    },
  },
  {
    name: 'quality/api-clients',
    files: ['app/lib/chat-providers/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', DUPLICATED_KEY_LIST, WRAPPED_API_ERROR],
    },
  },
  {
    name: 'quality/vue',
    files: ['app/**/*.vue'],
    ignores: ['app/components/ui/**'],
    plugins: { local: localRules },
    rules: {
      // バケツリレー
      'local/no-prop-drilling': 'error',
      'local/no-emit-relay': 'error',
      'vue/no-restricted-syntax': [
        'error',
        {
          selector: "VAttribute[directive=true][key.name.name='bind'] > VExpressionContainer > Identifier[name=/^((update|set|handle|on)[A-Z]|show(Alert|Confirm|Dialog)$)/]",
          message: '関数をpropsで渡さず、emit か composable を使ってください。',
        },
      ],
      'vue/prefer-v-model': 'error',

      // 書き方の統一
      'vue/component-api-style': ['error', ['script-setup']],
      'vue/block-lang': ['error', { script: { lang: 'ts' } }],
      'vue/define-props-declaration': ['error', 'type-based'],
      'vue/define-emits-declaration': ['error', 'type-based'],
      'vue/component-name-in-template-casing': ['error', 'PascalCase'],
      'vue/prefer-use-template-ref': 'error',
      'vue/prefer-true-attribute-shorthand': 'error',
      'vue/prefer-separate-static-class': 'error',
      'vue/no-useless-v-bind': 'error',
      'vue/no-static-inline-styles': 'error',
      'vue/no-restricted-block': ['error', { element: 'style', message: 'Tailwind のユーティリティクラスを使ってください。' }],

      // 不具合になりやすい書き方
      'vue/no-setup-props-reactivity-loss': 'error',
      'vue/no-ref-object-reactivity-loss': 'error',
      'vue/no-duplicate-attr-inheritance': 'error',
      'vue/no-template-target-blank': 'error',
      'vue/html-button-has-type': 'error',
      'vue/require-typed-ref': 'error',

      // 大きさ・未使用
      'vue/max-props': ['error', { maxProps: 8 }],
      'vue/max-template-depth': ['error', { maxDepth: 12 }],
      'vue/max-lines-per-block': ['error', { template: 200, script: 200, skipBlankLines: true }],
      'vue/no-unused-properties': ['error', { groups: ['props'] }],
      'vue/no-unused-emit-declarations': 'error',
      'vue/no-unused-refs': 'error',
      'vue/no-empty-component-block': 'error',
    },
  },
  {
    name: 'quality/tests',
    files: ['tests/**/*.spec.ts'],
    plugins: { local: localRules },
    rules: {
      'local/test-imports-source': 'error',
    },
  },
  prettierConfig
)
