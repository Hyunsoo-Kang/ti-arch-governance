import { COMPONENT_NAMES, type ComponentName } from '../catalog.js'

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

export const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): v is T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v)

export const isComponentName = (v: unknown): v is ComponentName => oneOf(v, COMPONENT_NAMES)
