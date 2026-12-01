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

/** 사용 중인 평가표 → 회차·수시 평가 선택지(서버·클라이언트 공용) */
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
