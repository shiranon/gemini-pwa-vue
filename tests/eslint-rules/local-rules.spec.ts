import { describe, it } from 'bun:test'
import { RuleTester } from 'eslint'
import tsParser from '@typescript-eslint/parser'
import vueParser from 'vue-eslint-parser'
import plugin from '../../eslint-rules/index.mjs'

RuleTester.describe = describe
RuleTester.it = it

const vueTester = new RuleTester({ languageOptions: { parser: vueParser, parserOptions: { parser: tsParser, sourceType: 'module' } } })
const tsTester = new RuleTester({ languageOptions: { parser: tsParser } })

const sfc = (template: string, script: string) => ({ filename: 'Sample.vue', code: `<template>${template}</template>\n<script setup lang="ts">\n${script}\n</script>` })
const importChild = "import Child from './Child.vue'"

vueTester.run('no-prop-drilling', plugin.rules['no-prop-drilling'], {
  valid: [
    // templateで表示に使っている
    sfc('<p>{{ title }}</p><Child :title="title" />', `${importChild}\ndefineProps<{ title: string }>()`),
    // scriptで使っている
    sfc('<Child :title="title" />', `${importChild}\nconst props = defineProps<{ title: string }>()\nconsole.log(props.title)`),
    // propsを丸ごと使っている場合は判定できないので報告しない
    sfc('<Child :title="title" />', `${importChild}\nconst props = defineProps<{ title: string }>()\nuseSample(props)`),
    // 汎用UI・外部ライブラリ・ネイティブ要素への受け渡しは末端での利用
    sfc('<Button :disabled="disabled" />', "import { Button } from '~/components/ui/button'\ndefineProps<{ disabled: boolean }>()"),
    sfc('<Icon :icon="icon" />', "import { Icon } from '@iconify/vue'\ndefineProps<{ icon: string }>()"),
    sfc('<input :value="value" />', 'defineProps<{ value: string }>()'),
    // 加工してから渡している
    sfc('<Child :title="title.trim()" />', `${importChild}\ndefineProps<{ title: string }>()`),
  ],
  invalid: [
    { ...sfc('<Child :title="title" />', `${importChild}\ndefineProps<{ title: string }>()`), errors: [{ messageId: 'drilled', data: { name: 'title' } }] },
    { ...sfc('<Child :title="props.title" />', `${importChild}\nconst props = defineProps<{ title: string }>()`), errors: [{ messageId: 'drilled' }] },
    { ...sfc('<Child :title="title" />', `${importChild}\nconst { title } = defineProps<{ title: string }>()`), errors: [{ messageId: 'drilled' }] },
    { ...sfc('<child :title="title as string" />', `${importChild}\ndefineProps<{ title: string }>()`), errors: [{ messageId: 'drilled' }] },
    {
      ...sfc('<Child :title="title" />', `${importChild}\ninterface Props { title?: string }\nconst props = withDefaults(defineProps<Props>(), { title: '' })`),
      errors: [{ messageId: 'drilled' }],
    },
    // 使っているpropsと流すだけのpropsを区別する
    { ...sfc('<p>{{ a }}</p><Child :a="a" :b="b" />', `${importChild}\ndefineProps<{ a: string; b: string }>()`), errors: [{ messageId: 'drilled', data: { name: 'b' } }] },
  ],
})

vueTester.run('no-emit-relay', plugin.rules['no-emit-relay'], {
  valid: [
    // 自分の操作からイベントを発火している
    sfc('<button @click="$emit(\'save\')" />', 'defineEmits<{ save: [] }>()'),
    // 値を加工・変換している
    sfc('<Child @select="$emit(\'select\', $event.id)" />', importChild),
    // 別の意味のイベントに変換している
    sfc('<Child @close="$emit(\'cancel\')" />', importChild),
    sfc('<Input @change="$emit(\'change\', $event)" />', "import { Input } from '~/components/ui/input'"),
  ],
  invalid: [
    { ...sfc('<Child @edit="$emit(\'edit\', $event)" />', importChild), errors: [{ messageId: 'relayed', data: { name: 'edit' } }] },
    { ...sfc('<Child @edit="(value) => emit(\'edit\', value)" />', importChild), errors: [{ messageId: 'relayed' }] },
    { ...sfc('<Child @update:model-value="$emit(\'update:modelValue\', $event)" />', importChild), errors: [{ messageId: 'relayed' }] },
  ],
})

tsTester.run('fetch-needs-signal', plugin.rules['fetch-needs-signal'], {
  valid: ['fetch(url, { signal: AbortSignal.timeout(1000) })', 'fetch(url, { signal })', 'fetch(url, options)', 'fetch(url, { ...options })', 'fetch(dataUrl)', 'client.fetch(url)'],
  invalid: [
    { code: 'fetch(url)', errors: [{ messageId: 'missing' }] },
    { code: "fetch(url, { method: 'POST' })", errors: [{ messageId: 'missing' }] },
  ],
})

tsTester.run('validate-external-data', plugin.rules['validate-external-data'], {
  valid: ['schema.parse(JSON.parse(text))', 'const data = JSON.parse(text) as unknown', 'const data = (await response.json()) as unknown', 'const name = value as string'],
  invalid: [
    { code: 'const data = JSON.parse(text) as Data', errors: [{ messageId: 'unchecked' }] },
    { code: 'const data = (await response.json()) as Data', errors: [{ messageId: 'unchecked' }] },
    { code: 'const body = (await readBody(event)) as Body', errors: [{ messageId: 'unchecked' }] },
  ],
})

const typedTester = new RuleTester({
  languageOptions: { parser: tsParser, parserOptions: { projectService: { allowDefaultProject: ['*.ts'] }, tsconfigRootDir: import.meta.dir } },
})
const settings = 'declare const logger: { info: (...args: unknown[]) => void }; declare const settings: { apiKey: string; model: string }; declare const list: { claudeApiKey?: string }[];'

typedTester.run('no-secret-logging', plugin.rules['no-secret-logging'], {
  valid: [`${settings} logger.info('送信', { model: settings.model })`, `${settings} logger.info('送信', { hasKey: settings.apiKey.length > 0 })`, `${settings} save(settings)`],
  invalid: [
    { code: `${settings} logger.info('送信', settings)`, errors: [{ messageId: 'secret', data: { name: 'apiKey' } }] },
    { code: `${settings} logger.info('送信', { settings })`, errors: [{ messageId: 'secret' }] },
    { code: `${settings} logger.info('送信', { ...settings })`, errors: [{ messageId: 'secret' }] },
    { code: `${settings} console.log(settings.apiKey)`, errors: [{ messageId: 'secret' }] },
    { code: `${settings} logger.info('送信', list[0])`, errors: [{ messageId: 'secret', data: { name: 'claudeApiKey' } }] },
  ],
})

tsTester.run('test-imports-source', plugin.rules['test-imports-source'], {
  valid: ["import { sum } from '~/lib/calc'", "import { sum } from '../../app/lib/calc'", "const { sum } = await import('~/lib/calc')", "const Child = await loadComponent('components/Child.vue')"],
  invalid: [
    { code: "import { expect } from 'bun:test'", errors: [{ messageId: 'missing' }] },
    { code: "import type { Chat } from '~/types/chat'", errors: [{ messageId: 'missing' }] },
    { code: "import Child from '~/components/Child.vue'", errors: [{ messageId: 'vueFile' }] },
  ],
})
