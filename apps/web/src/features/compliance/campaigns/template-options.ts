import type { Schemas } from '@tig/api-client'

export interface TemplateOption {
  id: string
  name: string
  versionNo: number
  items: number
  stages: number
}

export interface DivisionOption {
  code: string
  name: string
}

/** 서버·클라이언트 공용 */
export function templateOptionsOf(templates: readonly Schemas['TemplateDto'][]): TemplateOption[] {
  return templates
    .filter((tpl) => tpl.active)
    .map((tpl) => ({
      id: tpl.id,
      name: tpl.name,
      versionNo: tpl.version.versionNo,
      items: tpl.version.items.length,
      stages: tpl.approvalLine.stages.length,
    }))
}

/** 고치기 선택지: 이미 고른 평가표가 사용 중지됐으면 맨 앞에 끼워 둔다 */
export function templateChoicesFor(
  templates: TemplateOption[],
  current: { id: string; name: string; versionNo?: number | null | undefined },
): TemplateOption[] {
  if (templates.some((tpl) => tpl.id === current.id)) return templates
  return [
    { id: current.id, name: current.name, versionNo: current.versionNo ?? 0, items: 0, stages: 0 },
    ...templates,
  ]
}
