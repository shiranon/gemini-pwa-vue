// @ts-check
import { createConfigForNuxt } from '@nuxt/eslint-config/flat'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import prettierPlugin from 'eslint-plugin-prettier'
import prettierConfig from 'eslint-config-prettier'
import sonarjs from 'eslint-plugin-sonarjs'
import localRules from './eslint-rules/index.mjs'

/** 依存してよい向き: pages/components → stores/composables → lib → types */
const LAYER_ZONES = [
  { target: './app/types', from: './app', except: ['./types', './constants'], message: 'types は型と定数だけに依存してください。' },
  { target: './app/lib', from: ['./app/stores', './app/composables', './app/components', './app/pages'], message: 'lib から上位層 (stores / composables / components) に依存しないでください。' },
  { target: ['./app/stores', './app/composables'], from: ['./app/components', './app/pages'], message: 'stores / composables から画面に依存しないでください。' },
]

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
      'sonarjs/cognitive-complexity': ['error', 15],
      complexity: ['error', { max: 20, variant: 'modified' }],
      'max-depth': ['error', 4],
      'max-params': ['error', 4],
      'max-lines-per-function': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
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
      'no-restricted-syntax': [
        'error',
        {
          selector: "ArrayExpression > Literal[value='claudeApiKey']",
          message: 'APIキー名の一覧を複製しないでください。追加時に漏れるとキーがログやバックアップに出力されます。',
        },
      ],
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
      'vue/max-lines-per-block': ['error', { template: 250, script: 300, skipBlankLines: true }],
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
