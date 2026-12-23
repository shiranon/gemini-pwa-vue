import { createRenderer } from 'vue'

interface FakeNode {
  parent: FakeNode | null
}

const createNode = (): FakeNode => ({ parent: null })

const { createApp } = createRenderer<FakeNode, FakeNode>({
  insert: (node, parent) => {
    node.parent = parent
  },
  remove: (node) => {
    node.parent = null
  },
  createElement: createNode,
  createText: createNode,
  createComment: createNode,
  setText: () => {},
  setElementText: () => {},
  parentNode: (node) => node.parent,
  nextSibling: () => null,
  patchProp: () => {},
})

/** composable をコンポーネントの中で動かす。DOM なしで onMounted / onUnmounted も実行される */
export const withSetup = <T extends object>(composable: () => T) => {
  let result: T | undefined
  const app = createApp({
    setup: () => {
      result = composable()
      return () => null
    },
  })
  app.mount(createNode())
  if (!result) throw new Error('setup が実行されませんでした')
  return { result, unmount: () => app.unmount() }
}
