import { functionToolDefinitions } from './registry'

export const defaultEnabledFunctionToolNames: readonly string[] = Object.freeze(functionToolDefinitions.flatMap(({ declaration: { name }, meta }) => (name && meta.defaultEnabled ? [name] : [])))
