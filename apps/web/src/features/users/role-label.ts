import type { Schemas } from '@tig/api-client'

type Translate = (key: string) => string

export function roleLabel(t: Translate, role: Schemas['RoleAssignmentDto']): string {
  return [t(`role.${role.role}`), role.architectArea, role.division?.name].filter(Boolean).join(' · ')
}
